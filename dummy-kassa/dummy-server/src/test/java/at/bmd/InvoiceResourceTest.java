package at.bmd;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
class InvoiceResourceTest {

    @Test
    void trigger_withIndexOutOfRange_returnsServerError() {
        given()
                .when().post("/trigger/0")
                .then()
                .statusCode(500);
    }

    @Test
    void trigger_withValidIndex_whenBackendUnreachable_returnsBadGateway() {
        given()
                .when().post("/trigger/1")
                .then()
                .statusCode(502);
    }
}
