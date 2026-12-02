package at.bmd.endpoints;

import at.bmd.models.Company;
import at.bmd.models.Personalization;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.PersonalizationRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;

@QuarkusTest
class InvoiceAPITest {

    @Inject
    InvoiceRepository invoiceRepository;

    @Inject
    PersonalizationRepository personalizationRepository;

    // cash-register code of the personalization created in setUp(); every invoice in this test class
    // is submitted with this code, since createInvoice() now requires a valid one
    UUID personalizationCashRegisterId;

    @BeforeEach
    @Transactional
    void setUp() {
        invoiceRepository.listAll().forEach(invoiceRepository::delete);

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
        personalizationCashRegisterId = personalization.getPersonalizationCashRegisterId();
    }

    private String invoiceJson(long receiptNumber) {
        return """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": %d,
                  "receiptDate": "2026-07-08T10:00:00",
                  "customer": {
                    "name": "Max Mustermann",
                    "street": "Hauptstraße 1",
                    "town": "Wien",
                    "zip": "1010",
                    "country": "Österreich"
                  },
                  "items": [
                    {
                      "articleNumber": "a1",
                      "description": "Widget",
                      "quantity": 2,
                      "unitName": "Stk",
                      "amount": 9.99,
                      "taxRate": 20
                    }
                  ],
                  "payments": [
                    {
                      "paymentTypeNumber": 1,
                      "description": "BARZAHLUNG EUR",
                      "amount": 19.98
                    }
                  ]
                }
                """.formatted(personalizationCashRegisterId, receiptNumber);
    }

    @Test
    void createInvoice_persistsAndReturnsGeneratedIds() {
        given()
                .contentType("application/json")
                .body(invoiceJson(1001))
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(200)
                .body("id", notNullValue())
                .body("publicId", notNullValue())
                .body("receiptNumber", is(1001))
                .body("items.size()", is(1))
                .body("payments.size()", is(1))
                .body("customer.name", is("Max Mustermann"));
    }

    @Test
    void createInvoice_ignoresClientSuppliedId() {
        String body = """
                {
                  "id": 999999,
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1002,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [],
                  "payments": []
                }
                """.formatted(personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(200)
                .body("id", not(equalTo(999999)));
    }

    @Test
    void createInvoice_persistsItemAndPaymentFieldsCorrectly() {
        given()
                .contentType("application/json")
                .body(invoiceJson(1004))
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(200)
                .body("items[0].articleNumber", is("a1"))
                .body("items[0].description", is("Widget"))
                .body("items[0].quantity", is(2))
                .body("items[0].unitName", is("Stk"))
                .body("items[0].amount", is(9.99f))
                .body("items[0].taxRate", is(20.0f))
                .body("payments[0].paymentTypeNumber", is(1))
                .body("payments[0].description", is("BARZAHLUNG EUR"))
                .body("payments[0].amount", is(19.98f))
                .body("customer.street", is("Hauptstraße 1"))
                .body("customer.town", is("Wien"))
                .body("customer.zip", is("1010"))
                .body("customer.country", is("Österreich"));
    }

    @Test
    void createInvoice_withEmptyItemsAndPayments_succeeds() {
        String body = """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1005,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [],
                  "payments": []
                }
                """.formatted(personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(200)
                .body("items.size()", is(0))
                .body("payments.size()", is(0))
                .body("customer", is(nullValue()));
    }

    @Test
    void createInvoice_shouldNotTrustClientSuppliedPublicId() {
        UUID clientSuppliedId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        String body = """
                {
                  "publicId": "%s",
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1003,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [],
                  "payments": []
                }
                """.formatted(clientSuppliedId, personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(200)
                .body("publicId", not(equalTo(clientSuppliedId.toString())));
    }

    @Test
    void createInvoice_withoutPersonalizationCode_returnsBadRequest() {
        String body = """
                {
                  "receiptNumber": 1006,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [],
                  "payments": []
                }
                """;

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(400);
    }

    @Test
    void createInvoice_withUnknownPersonalizationCode_returnsBadRequest() {
        String body = """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1007,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [],
                  "payments": []
                }
                """.formatted(UUID.randomUUID());

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(400);
    }

    @Test
    void createInvoice_withoutItemsList_returnsBadRequestInsteadOfCrashing() {
        String body = """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1009,
                  "receiptDate": "2026-07-08T10:00:00",
                  "payments": []
                }
                """.formatted(personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(400);
    }

    @Test
    void createInvoice_withItemMissingTaxRate_returnsBadRequestInsteadOfCrashing() {
        String body = """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1010,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [
                    {
                      "articleNumber": "a1",
                      "description": "Widget",
                      "quantity": 1,
                      "unitName": "Stk",
                      "amount": 9.99
                    }
                  ],
                  "payments": []
                }
                """.formatted(personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(400);
    }

    @Test
    void createInvoice_withUnmatchedTaxRate_returnsBadRequestInsteadOfCrashing() {
        String body = """
                {
                  "personalizationCashRegisterId": "%s",
                  "receiptNumber": 1011,
                  "receiptDate": "2026-07-08T10:00:00",
                  "items": [
                    {
                      "articleNumber": "a1",
                      "description": "Widget",
                      "quantity": 1,
                      "unitName": "Stk",
                      "amount": 9.99,
                      "taxRate": 7.0
                    }
                  ],
                  "payments": []
                }
                """.formatted(personalizationCashRegisterId);

        given()
                .contentType("application/json")
                .body(body)
                .when().post("/saveInvoiceAndCreateQRCode/invoice")
                .then()
                .statusCode(400);
    }
}
