package at.bmd.endpoints;

import at.bmd.models.Invoice;
import at.bmd.repository.InvoiceRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;

@QuarkusTest
class InvoiceUrlAPITest {

    @Inject
    InvoiceRepository invoiceRepository;

    @Transactional
    Invoice persistInvoice(long receiptNumber) {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(receiptNumber);
        invoice.setReceiptDate(LocalDateTime.now());
        invoice.setItems(List.of());
        invoice.setPayments(List.of());
        invoiceRepository.persist(invoice);
        return invoice;
    }

    @Test
    void getInvoiceUrl_forExistingInvoice_returnsUrlContainingPublicId() {
        Invoice invoice = persistInvoice(5001L);

        given()
                .when().get("/saveInvoiceAndCreateQRCode/url/" + invoice.getPublicId())
                .then()
                .statusCode(200)
                .body(containsString("invoice/" + invoice.getPublicId()))
                .body(endsWith(invoice.getPublicId().toString()));
    }

    @Test
    void getInvoiceUrl_forUnknownPublicId_returnsNotFound() {
        given()
                .when().get("/saveInvoiceAndCreateQRCode/url/" + UUID.randomUUID())
                .then()
                .statusCode(404);
    }

    // NOTE: the "multiple invoices found for publicId" 409 branch (invoices.size() > 1) is not
    // covered here for the same reason as InvoiceQRCodeAPITest: Invoice.publicId has a real DB
    // unique constraint, so that state can't actually be produced - the branch is defensive/
    // unreachable dead code given the current schema.
}
