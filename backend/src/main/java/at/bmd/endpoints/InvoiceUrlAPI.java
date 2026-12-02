package at.bmd.endpoints;

import at.bmd.models.Invoice;
import at.bmd.repository.InvoiceRepository;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.util.List;
import java.util.UUID;

// part of the "save invoice and create QR-Code" workflow (see InvoiceAPI, InvoiceQRCodeAPI):
// exposes the invoice's public web-view URL, mainly for easier manual testing
@Path("/saveInvoiceAndCreateQRCode")
public class InvoiceUrlAPI {

    private static final Logger LOG = Logger.getLogger(InvoiceUrlAPI.class);

    @ConfigProperty(name = "qrcode.link.base-url")
    String path;

    @Inject
    InvoiceRepository invoiceRepository;

    // Get the Url for the invoice
    // for easier testing
    @GET
    @Produces(MediaType.TEXT_PLAIN)
    @Path("/url/{publicId}")
    public Response getInvoiceURl(@PathParam("publicId") UUID publicId) {

        List<Invoice> invoices = invoiceRepository.list("publicId", publicId);

        if (invoices == null || invoices.isEmpty()) {
            LOG.warnf("getInvoiceURl: no invoice found for publicId=%s", publicId);
            return Response.status(Response.Status.NOT_FOUND)
                    .entity("Invoice not found for ID: " + publicId).build();
        }

        if (invoices.size() > 1) {
            LOG.errorf("getInvoiceURl: %d invoices found for publicId=%s (expected exactly 1)", invoices.size(), publicId);
            return Response.status(Response.Status.CONFLICT)
                    .entity("Multiple invoices found for this ID").build();
        }

        String url = path + "invoice/" + publicId;

        return Response.ok().entity(url).build();
    }
}
