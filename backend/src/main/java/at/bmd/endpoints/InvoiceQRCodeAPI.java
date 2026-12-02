package at.bmd.endpoints;

import at.bmd.models.Invoice;
import at.bmd.repository.InvoiceRepository;
import at.bmd.service.InvoiceQRCodeService;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.util.List;
import java.util.UUID;

// second step of the "save invoice and create QR-Code" workflow (see InvoiceAPI, InvoiceUrlAPI):
// builds the web-view link for the invoice, encodes it as a QR-Code (SVG) and stores it on the invoice
@Path("/saveInvoiceAndCreateQRCode")
public class InvoiceQRCodeAPI {

    private static final Logger LOG = Logger.getLogger(InvoiceQRCodeAPI.class);

    @Inject
    InvoiceQRCodeService qrCodeService;

    @Inject
    InvoiceRepository invoiceRepository;

    @ConfigProperty(name = "qrcode.link.base-url")
    String path;


    // create the QR-Code linking to the web view of the invoice and persist it on the invoice's qrCode field
    @POST
    @Path("/qr")
    @Consumes(MediaType.APPLICATION_JSON)
    @Produces(MediaType.TEXT_PLAIN)
    @Transactional
    public String createQRCode(UUID publicId) {

        if (publicId == null) {
            LOG.warn("createQRCode called without a publicId");
            throw new WebApplicationException("publicId must not be null", Response.Status.BAD_REQUEST);
        }

        List<Invoice> searchInvoice = invoiceRepository.list("publicId", publicId);

        if (searchInvoice.isEmpty()) {
            LOG.warnf("createQRCode: no invoice found for publicId=%s", publicId);
            throw new WebApplicationException("Invoice not found for publicId: " + publicId, Response.Status.NOT_FOUND);
        }

        if (searchInvoice.size() > 1) {
            LOG.errorf("createQRCode: %d invoices found for publicId=%s (expected exactly 1)", searchInvoice.size(), publicId);
            throw new WebApplicationException("Multiple invoices found for publicId: " + publicId, Response.Status.CONFLICT);
        }

        String link = path + "invoice/" + publicId;
        String qrCode = qrCodeService.createQRCode(link);

        invoiceRepository.update("qrCode = ?1 where publicId = ?2", qrCode, publicId);

        LOG.infof("QR code created and stored for publicId=%s", publicId);

        return qrCode;
    }

}
