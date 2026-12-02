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
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class InvoiceQRCodeAPITest {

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

    @Transactional
    Invoice reload(Long id) {
        return invoiceRepository.findById(id);
    }

    @Test
    void createQRCode_forExistingInvoice_returnsSvgAndPersistsIt() {
        Invoice invoice = persistInvoice(3001L);

        String svg = given()
                .contentType("application/json")
                .body("\"" + invoice.getPublicId() + "\"")
                .when().post("/saveInvoiceAndCreateQRCode/qr")
                .then()
                .statusCode(200)
                .extract().asString();

        assertTrue(svg.trim().startsWith("<svg"));
        assertTrue(svg.trim().endsWith("</svg>"));

        Invoice reloaded = reload(invoice.getId());
        assertEquals(svg, reloaded.getQrCode());
    }

    @Test
    void createQRCode_forUnknownPublicId_doesNotReturnSuccess() {
        given()
                .contentType("application/json")
                .body("\"" + UUID.randomUUID() + "\"")
                .when().post("/saveInvoiceAndCreateQRCode/qr")
                .then()
                .statusCode(not(200));
    }

    @Test
    void createQRCode_withNullPublicId_returns400() {
        given()
                .contentType("application/json")
                .body("null")
                .when().post("/saveInvoiceAndCreateQRCode/qr")
                .then()
                .statusCode(400);
    }

    // NOTE: the "multiple invoices found for publicId" 409 branch (searchInvoice.size() > 1) is not
    // covered here: Invoice.publicId has a real DB unique constraint (see Invoice.java), so that
    // state can't actually be produced even via a native UPDATE (it throws a constraint violation
    // instead) - the branch is defensive/unreachable dead code given the current schema.
}
