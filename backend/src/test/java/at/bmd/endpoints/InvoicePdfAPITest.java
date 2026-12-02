package at.bmd.endpoints;

import at.bmd.models.Company;
import at.bmd.models.Customer;
import at.bmd.models.Invoice;
import at.bmd.models.Item;
import at.bmd.models.Personalization;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.PersonalizationRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class InvoicePdfAPITest {

    @Inject
    InvoiceRepository invoiceRepository;

    @Inject
    PersonalizationRepository personalizationRepository;

    @Transactional
    Long persistPersonalization() {
        Company company = new Company();
        company.setName("Musterfirma GmbH");
        company.setStreet("Hauptstraße");
        company.setHouseNumber("1");
        company.setCity("Steyr");
        company.setPostalCode("4400");
        company.setCountry("AUT");

        Personalization personalization = new Personalization();
        personalization.setCompany(company);
        personalization.setAccentColor("#000000");
        personalization.setCustomElementsList(List.of());
        personalization.setShow_invoicePosition(true);
        personalization.setShow_unitPrice(true);
        personalization.setShow_taxLetter(true);

        personalizationRepository.persist(personalization);
        return personalization.getId();
    }

    @Transactional
    Invoice persistInvoice(long receiptNumber) {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(receiptNumber);
        invoice.setReceiptDate(LocalDateTime.now());
        invoice.setPersonalizationId(persistPersonalization());

        Customer customer = new Customer();
        customer.setName("Max Mustermann");
        customer.setStreet("Hauptstraße 1");
        customer.setTown("Steyr");
        customer.setZip("4400");
        customer.setCountry("AUT");
        invoice.setCustomer(customer);

        Item item = new Item();
        item.setArticleNumber("A1");
        item.setDescription("Testartikel");
        item.setQuantity(2);
        item.setUnitName("Stk");
        item.setAmount(BigDecimal.valueOf(19.98));
        item.setTaxRate(20.0);
        invoice.setItems(List.of(item));

        invoice.setPayments(List.of());
        invoiceRepository.persist(invoice);
        return invoice;
    }

    @Transactional
    Invoice persistInvoiceWithoutCustomer(long receiptNumber) {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(receiptNumber);
        invoice.setReceiptDate(LocalDateTime.now());
        invoice.setPersonalizationId(persistPersonalization());
        invoice.setItems(List.of());
        invoice.setPayments(List.of());
        invoiceRepository.persist(invoice);
        return invoice;
    }

    @Test
    void createPdf_forExistingInvoice_returnsPdfBytes() {
        Invoice invoice = persistInvoice(4001L);

        byte[] pdf = given()
                .when().get("/createPdf/" + invoice.getPublicId())
                .then()
                .statusCode(200)
                .extract().asByteArray();

        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"), "Response should start with the PDF magic bytes");
    }

    @Test
    void createPdf_forExistingInvoice_setsPdfContentTypeAndFilename() {
        Invoice invoice = persistInvoice(4002L);

        given()
                .when().get("/createPdf/" + invoice.getPublicId())
                .then()
                .statusCode(200)
                .contentType("application/pdf")
                .header("Content-Disposition", equalTo("inline; filename=Beleg_4002.pdf"));
    }

    @Test
    void createPdf_forInvoiceWithoutCustomer_doesNotCrash() {
        Invoice invoice = persistInvoiceWithoutCustomer(4003L);

        byte[] pdf = given()
                .when().get("/createPdf/" + invoice.getPublicId())
                .then()
                .statusCode(200)
                .extract().asByteArray();

        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"), "Response should start with the PDF magic bytes");
    }

    @Test
    void createPdf_forUnknownPublicId_doesNotReturnSuccess() {
        given()
                .when().get("/createPdf/" + UUID.randomUUID())
                .then()
                .statusCode(not(200));
    }
}
