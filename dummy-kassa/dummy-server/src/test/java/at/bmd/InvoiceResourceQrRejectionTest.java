package at.bmd;

import at.bmd.support.FakeBackendRejectsQrResource;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
@QuarkusTestResource(value = FakeBackendRejectsQrResource.class, restrictToAnnotatedClass = true)
class InvoiceResourceQrRejectionTest {

    @Test
    void trigger_whenBackendRejectsQrRequest_forwardsBackendStatus() {
        given()
                .when().post("/trigger/1")
                .then()
                .statusCode(404);
    }
}
