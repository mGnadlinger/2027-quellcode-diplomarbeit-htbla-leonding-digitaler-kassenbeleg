package at.bmd;

import at.bmd.support.FakeBackendMissingPublicIdResource;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
@QuarkusTestResource(value = FakeBackendMissingPublicIdResource.class, restrictToAnnotatedClass = true)
class InvoiceResourceMissingPublicIdTest {

    @Test
    void trigger_whenBackendReturnsNoPublicId_returnsBadGateway() {
        given()
                .when().post("/trigger/1")
                .then()
                .statusCode(502);
    }
}
