package at.bmd;

import at.bmd.support.FakeBackendHappyPathResource;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;

@QuarkusTest
@QuarkusTestResource(value = FakeBackendHappyPathResource.class, restrictToAnnotatedClass = true)
class InvoiceResourceHappyPathTest {

    @Test
    void trigger_withReachableBackend_returnsQrCodeAndInvoiceUrl() {
        given()
                .when().post("/trigger/1")
                .then()
                .statusCode(200)
                .body("qrCode", is("<svg>fake-qr</svg>"))
                .body("invoiceUrl", containsString("/invoice/"));
    }
}
