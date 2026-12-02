package at.bmd.endpoints;

import at.bmd.models.dto.InvoiceDto;
import at.bmd.service.InvoiceDtoService;
import at.bmd.service.InvoicePdfService;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.util.UUID;

// generate and download the invoice PDF
@Path("/createPdf")
public class InvoicePdfAPI {

    private static final Logger LOG = Logger.getLogger(InvoicePdfAPI.class);

    @Inject
    InvoiceDtoService invoiceDtoService;

    @Inject
    InvoicePdfService invoicePdfService;


    // create the PDF; invoiceDtoService.getInvoiceDto() already throws NOT_FOUND/CONFLICT if publicId doesn't resolve to exactly one invoice.
    // GET (not POST) so the URL can be opened directly in a browser tab - needed so the phone's native
    // PDF viewer + its own native share button (which correctly lists apps like BMD Go) can be used;
    // "inline" disposition displays it in the browser instead of forcing a download.
    @GET
    @Path("/{publicId}")
    @Produces("application/pdf")
    public Response createPdf(@PathParam("publicId") UUID publicId) {

        if (publicId == null) {
            LOG.warn("createPdf called without a publicId");
            throw new WebApplicationException("publicId must not be null", Response.Status.BAD_REQUEST);
        }

        InvoiceDto invoiceDto = invoiceDtoService.getInvoiceDto(publicId);

        LOG.debugf("Generating PDF for publicId=%s, receiptNumber=%s", publicId, invoiceDto.receiptNumber());

        byte[] pdf = invoicePdfService.createPdf(invoiceDto);

        LOG.infof("PDF generated for publicId=%s, receiptNumber=%s", publicId, invoiceDto.receiptNumber());

        return Response.ok(pdf)
                .header("Content-Disposition", "inline; filename=Beleg_" + invoiceDto.receiptNumber() + ".pdf")
                .build();

    }
}
