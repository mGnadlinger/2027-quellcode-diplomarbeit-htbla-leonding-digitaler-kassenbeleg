package at.bmd;

import at.bmd.support.FakeBackendRejectsInvoiceResource;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
@QuarkusTestResource(value = FakeBackendRejectsInvoiceResource.class, restrictToAnnotatedClass = true)
class InvoiceResourceInvoiceRejectionTest {

    @Test
    void trigger_whenBackendRejectsInvoice_forwardsBackendStatus() {
        given()
                .when().post("/trigger/1")
                .then()
                .statusCode(409);
    }
}
