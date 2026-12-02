package at.bmd.service;

import at.bmd.models.dto.InvoiceDto;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import io.quarkus.qute.Template;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

@ApplicationScoped
public class InvoicePdfService {

    // field name "invoice" resolves to src/main/resources/templates/invoice.html (Qute convention)
    private static final Logger LOG = Logger.getLogger(InvoicePdfService.class);

    @Inject
    Template invoice;

    // render the invoice.html Qute template and convert it to a PDF via openhtmltopdf
    public byte[] createPdf(InvoiceDto invoiceDto) {

        String html;
        try {
            html = invoice.data("invoice", invoiceDto).render();
        } catch (RuntimeException e) {
            LOG.errorf(e, "Failed to render PDF template for receiptNumber=%s", invoiceDto.receiptNumber());
            throw e;
        }

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PdfRendererBuilder builder = new PdfRendererBuilder();
        // fast mode (the default since openhtmltopdf 1.0.5) doesn't repeat -fs-table-paginate
        // thead/tfoot rows across page breaks, which the invoice needs for multi-page item tables
        builder.useSlowMode();
        builder.withHtmlContent(html, null);
        builder.toStream(out);
        try {
            builder.run();
        } catch (IOException e) {
            LOG.errorf(e, "Error generating PDF for receiptNumber=%s", invoiceDto.receiptNumber());
            throw new WebApplicationException("Error generating PDF: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        return out.toByteArray();


    }
}
