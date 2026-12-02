package at.bmd.endpoints;

import at.bmd.models.Personalization;
import at.bmd.models.User;
import at.bmd.models.dto.InvoiceSummaryDto;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.UserRepository;
import at.bmd.service.InvoiceDtoService;
import at.bmd.service.InvoiceEventService;
import io.smallrye.mutiny.Multi;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;
import org.jboss.resteasy.reactive.RestStreamElementType;

import java.util.List;
import java.util.UUID;

// read access to already-saved invoices, used by the frontend to display them
@Path("/invoices")
public class InvoiceDataAPI {

    private static final Logger LOG = Logger.getLogger(InvoiceDataAPI.class);

    @Inject
    UserRepository userRepository;

    @Inject
    InvoiceDtoService invoiceDtoService;

    @Inject
    InvoiceEventService invoiceEventService;

    @Inject
    InvoiceRepository invoiceRepository;


    // get one invoice as an InvoiceDto (with calculated sums/taxes), looked up by its public id
    @GET
    @Produces(MediaType.APPLICATION_JSON)
    @Path("/search/{publicId}")
    public Response getInvoice(@PathParam("publicId") UUID publicId) {
        LOG.debugf("Looking up invoice with publicId=%s", publicId);
        return Response.ok(invoiceDtoService.getInvoiceDto(publicId)).build();
    }


    // records one open of the public invoice link (called once by the /invoice/:id page, not by the
    // merchant's own overview preview, so viewCount reflects actual customer-facing link opens).
    // incrementViewCount() carries its own @Transactional boundary (see InvoiceRepository) so its
    // transaction is already committed by the time we notify listeners below - otherwise a client
    // refetching in response to the ping could race the commit and still see the old count.
    @POST
    @Path("/{publicId}/view")
    public Response trackView(@PathParam("publicId") UUID publicId) {
        int updated = invoiceRepository.incrementViewCount(publicId);

        if (updated == 0) {
            LOG.warnf("trackView: no invoice found for publicId=%s", publicId);
            return Response.status(Response.Status.NOT_FOUND).build();
        }

        invoiceEventService.notifyInvoiceViewed();
        return Response.noContent().build();
    }


    // get all invoices of a user's personalizations as lightweight summaries (publicId, receiptNumber,
    // receiptDate, receiptSum), for populating the invoice overview list
    @GET
    @Produces(MediaType.APPLICATION_JSON)
    @Path("/all/{userId}")
    public Response getAllInvoicesFromUser(@PathParam("userId") Long userId) {

        User user = userRepository.findById(userId);

        if (user == null) {
            LOG.warnf("getAllInvoicesFromUser: no user found for userId=%s", userId);
            return Response.status(Response.Status.NOT_FOUND)
                    .entity("No user found").build();
        }

        List<Long> personalizationIds = user.getPersonalizationList().stream()
                .map(Personalization::getId)
                .toList();

        List<InvoiceSummaryDto> summaries = invoiceDtoService.getInvoiceSummariesForUser(personalizationIds);

        if (summaries.isEmpty()) {
            LOG.warnf("getAllInvoicesFromUser found no invoices for userId=%s", userId);
            return Response.status(Response.Status.NOT_FOUND)
                    .entity("No invoices found").build();
        }

        LOG.debugf("getAllInvoicesFromUser returned %d invoice(s) for userId=%s", summaries.size(), userId);

        return Response.ok(summaries).build();

    }


    // pushes a ping whenever any invoice is created, so the invoice overview page can refetch its
    // list instead of polling for changes
    @GET
    @Path("/events")
    @Produces(MediaType.SERVER_SENT_EVENTS)
    @RestStreamElementType(MediaType.TEXT_PLAIN)
    public Multi<String> streamInvoiceEvents() {
        return invoiceEventService.stream();
    }

}

