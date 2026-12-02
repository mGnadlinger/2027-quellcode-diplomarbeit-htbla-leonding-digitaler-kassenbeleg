package at.bmd.endpoints;

import at.bmd.models.Company;
import at.bmd.models.Customer;
import at.bmd.models.Invoice;
import at.bmd.models.Item;
import at.bmd.models.Payment;
import at.bmd.models.Personalization;
import at.bmd.models.User;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.PersonalizationRepository;
import at.bmd.repository.UserRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;

@QuarkusTest
class InvoiceDataAPITest {

    @Inject
    InvoiceRepository invoiceRepository;

    @Inject
    PersonalizationRepository personalizationRepository;

    @Inject
    UserRepository userRepository;

    UUID publicId;

    // id of the user created in setUp(); all invoices in this test class belong to its personalizations
    Long userId;

    private Personalization buildPersonalization() {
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
        return personalization;
    }

    // creates the test user together with its first personalization; sets the userId field
    @Transactional
    Long persistPersonalization() {
        Personalization personalization = buildPersonalization();

        User user = new User();
        user.setName("Invoicedata Test User");
        user.setEmail("invoicedata-test-" + UUID.randomUUID() + "@example.com");
        user.setPersonalizationList(new ArrayList<>(List.of(personalization)));
        userRepository.persist(user);
        userId = user.getId();

        return personalization.getId();
    }

    // attaches an additional personalization to the given (already persisted) user
    @Transactional
    Long persistPersonalizationForUser(Long existingUserId) {
        Personalization personalization = buildPersonalization();
        personalizationRepository.persist(personalization);

        User user = userRepository.findById(existingUserId);
        user.getPersonalizationList().add(personalization);

        return personalization.getId();
    }

    @BeforeEach
    @Transactional
    void setUp() {
        invoiceRepository.listAll().forEach(invoiceRepository::delete);

        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(2001L);
        invoice.setReceiptDate(LocalDateTime.of(2026, 7, 8, 10, 0));
        invoice.setPersonalizationId(persistPersonalization());

        Customer customer = new Customer();
        customer.setName("Erika Musterfrau");
        customer.setStreet("Ringstraße 5");
        customer.setTown("Graz");
        customer.setZip("8010");
        customer.setCountry("Österreich");
        invoice.setCustomer(customer);

        Item item1 = new Item();
        item1.setArticleNumber("a1");
        item1.setDescription("Widget");
        item1.setQuantity(2);
        item1.setUnitName("Stk");
        item1.setAmount(new BigDecimal("9.99"));
        item1.setTaxRate(20.0);

        Item item2 = new Item();
        item2.setArticleNumber("a2");
        item2.setDescription("Gadget");
        item2.setQuantity(1);
        item2.setUnitName("Stk");
        item2.setAmount(new BigDecimal("5.00"));
        item2.setTaxRate(20.0);

        invoice.setItems(List.of(item1, item2));

        Payment payment = new Payment();
        payment.setPaymentTypeNumber(1);
        payment.setDescription("BARZAHLUNG EUR");
        payment.setAmount(new BigDecimal("24.98"));
        invoice.setPayments(List.of(payment));

        invoiceRepository.persist(invoice);
        publicId = invoice.getPublicId();
    }

    @Transactional
    Invoice persistInvoiceWithoutCustomer(long receiptNumber) {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(receiptNumber);
        invoice.setReceiptDate(LocalDateTime.now());
        invoice.setPersonalizationId(persistPersonalizationForUser(userId));
        invoice.setItems(List.of());
        invoice.setPayments(List.of());
        invoiceRepository.persist(invoice);
        return invoice;
    }

    @Test
    void getInvoice_returnsDtoWithComputedSum() {
        given()
                .when().get("/invoices/search/" + publicId)
                .then()
                .statusCode(200)
                .body("customer.name", is("Erika Musterfrau"))
                .body("items.size()", is(2))
                .body("payments.size()", is(1))
                .body("receiptSum", is(24.98f));
    }

    @Test
    void getInvoice_returnsItemsWithGrossAndUnitPrice() {
        given()
                .when().get("/invoices/search/" + publicId)
                .then()
                .statusCode(200)
                .body("items[0].unitPrice", is(9.99f))
                .body("items[0].price", is(19.98f))
                .body("items[1].unitPrice", is(5.00f))
                .body("items[1].price", is(5.00f));
    }

    @Test
    void getInvoice_groupsTaxesBySameRateIntoOneEntry() {
        given()
                .when().get("/invoices/search/" + publicId)
                .then()
                .statusCode(200)
                .body("taxes.size()", is(1))
                .body("taxes[0].tax", is(20.0f))
                .body("taxes[0].net", is(19.98f))
                .body("taxes[0].taxAmount", is(5.00f))
                .body("taxes[0].gross", is(24.98f));
    }

    @Test
    void getInvoice_groupsTaxesByRate_whenItemsHaveDifferentRates() {
        Invoice invoice = persistInvoiceWithDifferentTaxRates();

        given()
                .when().get("/invoices/search/" + invoice.getPublicId())
                .then()
                .statusCode(200)
                .body("taxes.size()", is(2))
                .body("taxes[0].tax", is(10.0f))
                .body("taxes[0].net", is(90.0f))
                .body("taxes[0].taxAmount", is(10.0f))
                .body("taxes[0].gross", is(100.0f))
                .body("taxes[1].tax", is(20.0f))
                .body("taxes[1].net", is(40.0f))
                .body("taxes[1].taxAmount", is(10.0f))
                .body("taxes[1].gross", is(50.0f));
    }

    @Transactional
    Invoice persistInvoiceWithDifferentTaxRates() {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(2004L);
        invoice.setReceiptDate(LocalDateTime.now());
        invoice.setPersonalizationId(persistPersonalization());

        Item lowTaxItem = new Item();
        lowTaxItem.setArticleNumber("t10");
        lowTaxItem.setDescription("Buch");
        lowTaxItem.setQuantity(1);
        lowTaxItem.setUnitName("Stk");
        lowTaxItem.setAmount(new BigDecimal("100.00"));
        lowTaxItem.setTaxRate(10.0);

        Item highTaxItem = new Item();
        highTaxItem.setArticleNumber("t20");
        highTaxItem.setDescription("Zubehör");
        highTaxItem.setQuantity(1);
        highTaxItem.setUnitName("Stk");
        highTaxItem.setAmount(new BigDecimal("50.00"));
        highTaxItem.setTaxRate(20.0);

        invoice.setItems(List.of(lowTaxItem, highTaxItem));
        invoice.setPayments(List.of());
        invoiceRepository.persist(invoice);
        return invoice;
    }

    @Test
    void getInvoice_unknownPublicId_returnsNotFound() {
        given()
                .when().get("/invoices/search/" + UUID.randomUUID())
                .then()
                .statusCode(404);
    }

    @Test
    void getInvoice_withoutCustomer_doesNotCrash() {
        Invoice invoice = persistInvoiceWithoutCustomer(2002L);

        given()
                .when().get("/invoices/search/" + invoice.getPublicId())
                .then()
                .statusCode(200);
    }

    @Test
    void getAllInvoices_returnsPersistedInvoices() {
        given()
                .when().get("/invoices/all/" + userId)
                .then()
                .statusCode(200)
                .body("size()", is(1))
                .body("[0].receiptNumber", is(2001));
    }

    @Test
    void getAllInvoices_withMultiplePersistedInvoices_returnsAllOfThem() {
        persistInvoiceWithoutCustomer(2003L);

        given()
                .when().get("/invoices/all/" + userId)
                .then()
                .statusCode(200)
                .body("size()", is(2));
    }

    @Transactional
    void clearAllInvoices() {
        invoiceRepository.listAll().forEach(invoiceRepository::delete);
    }

    @Test
    void getAllInvoices_whenNoneExist_returnsNotFound() {
        clearAllInvoices();

        given()
                .when().get("/invoices/all/" + userId)
                .then()
                .statusCode(404);
    }

    @Test
    void getAllInvoices_unknownUserId_returnsNotFound() {
        given()
                .when().get("/invoices/all/999999999")
                .then()
                .statusCode(404);
    }

    @Test
    void trackView_incrementsViewCount() {
        given().when().post("/invoices/" + publicId + "/view").then().statusCode(204);
        given().when().post("/invoices/" + publicId + "/view").then().statusCode(204);

        given()
                .when().get("/invoices/all/" + userId)
                .then()
                .statusCode(200)
                .body("[0].viewCount", is(2));
    }

    @Test
    void trackView_unknownPublicId_returnsNotFound() {
        given()
                .when().post("/invoices/" + UUID.randomUUID() + "/view")
                .then()
                .statusCode(404);
    }
}
