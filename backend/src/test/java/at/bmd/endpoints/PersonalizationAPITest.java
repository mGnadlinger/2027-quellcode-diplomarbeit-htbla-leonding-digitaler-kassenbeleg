package at.bmd.endpoints;

import at.bmd.repository.UserRepository;
import at.bmd.support.UserFixtures;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;

@QuarkusTest
class PersonalizationAPITest {

    @Inject
    UserRepository userRepository;

    @BeforeEach
    @Transactional
    void clearUsers() {
        userRepository.listAll().forEach(userRepository::delete);
    }

    private static String userJson(String name, String email, String companyName) {
        return UserFixtures.userJson(name, email, "#ff0000", companyName);
    }

    private static String personalizationJson(Long userId, String companyName) {
        return """
                {
                  "userId": %d,
                  "company": {
                    "name": "%s",
                    "street": "Sierninger Straße",
                    "houseNumber": "190",
                    "city": "Steyr",
                    "postalCode": "4400",
                    "country": "Österreich"
                  },
                  "accentColor": "#00ff00",
                  "customElementsList": [],
                  "show_invoicePosition": true,
                  "show_unitPrice": true,
                  "show_taxLetter": true
                }
                """.formatted(userId, companyName);
    }

    private Response createUser(String name, String email, String companyName) {
        return given()
                .contentType("application/json")
                .body(userJson(name, email, companyName))
                .when().post("/userPersonalization/saveUser");
    }

    @Test
    void listPersonalizations_includesEveryPersonalizationAsSummary() {
        createUser("Lister One", "lister1@example.com", "Lister Company One");

        given()
                .when().get("/saveInvoicePersonalization/personalization")
                .then()
                .statusCode(200)
                .body("companyName", hasItem("Lister Company One"));
    }

    @Test
    void getPersonalization_returnsFullDtoForExistingId() {
        Response userResponse = createUser("Getter", "getter@example.com", "Getter Company");
        long personalizationId = userResponse.jsonPath().getLong("personalizationList[0].id");

        given()
                .when().get("/saveInvoicePersonalization/personalization/" + personalizationId)
                .then()
                .statusCode(200)
                .body("companyDto.name", is("Getter Company"));
    }

    @Test
    void getPersonalization_unknownId_returns404() {
        given()
                .when().get("/saveInvoicePersonalization/personalization/999999999")
                .then()
                .statusCode(404);
    }

    @Test
    void createPersonalization_missingUserId_returns400() {
        given()
                .contentType("application/json")
                .body("""
                        {
                          "company": { "name": "No User Co", "street": "s", "houseNumber": "1", "city": "c", "postalCode": "1", "country": "AT" },
                          "accentColor": "#000000",
                          "customElementsList": [],
                          "show_invoicePosition": true,
                          "show_unitPrice": true,
                          "show_taxLetter": true
                        }
                        """)
                .when().post("/saveInvoicePersonalization/personalization")
                .then()
                .statusCode(400);
    }

    @Test
    void createPersonalization_unknownUserId_returns404() {
        given()
                .contentType("application/json")
                .body(personalizationJson(999999999L, "Ghost Co"))
                .when().post("/saveInvoicePersonalization/personalization")
                .then()
                .statusCode(404);
    }

    @Test
    void createPersonalization_secondForSameCompany_autoNamesWithIncrementedDesignNumber() {
        Response userResponse = createUser("Namer", "namer@example.com", "Namer Company");
        long userId = userResponse.jsonPath().getLong("id");
        // saveUser already created "Namer Company Design1" as the starter personalization

        given()
                .contentType("application/json")
                .body(personalizationJson(userId, "Namer Company"))
                .when().post("/saveInvoicePersonalization/personalization")
                .then()
                .statusCode(200)
                .body("name", is("Namer Company Design2"));
    }

    @Test
    void updatePersonalization_unknownId_returns404() {
        given()
                .contentType("application/json")
                .body(personalizationJson(1L, "Whatever Co"))
                .when().put("/saveInvoicePersonalization/personalization/999999999")
                .then()
                .statusCode(404);
    }

    @Test
    void updatePersonalization_success_updatesAccentColorAndCompany() {
        Response userResponse = createUser("Updater", "updater@example.com", "Updater Company");
        long personalizationId = userResponse.jsonPath().getLong("personalizationList[0].id");
        long userId = userResponse.jsonPath().getLong("id");

        given()
                .contentType("application/json")
                .body(personalizationJson(userId, "Updater Company Renamed"))
                .when().put("/saveInvoicePersonalization/personalization/" + personalizationId)
                .then()
                .statusCode(200)
                .body("accentColor", is("#00ff00"))
                .body("company.name", is("Updater Company Renamed"));
    }

    @Test
    void renamePersonalization_blankName_returns400() {
        given()
                .contentType("application/json")
                .body("""
                        { "name": "   " }
                        """)
                .when().patch("/saveInvoicePersonalization/personalization/1/name")
                .then()
                .statusCode(400);
    }

    @Test
    void renamePersonalization_unknownId_returns404() {
        given()
                .contentType("application/json")
                .body("""
                        { "name": "New Label" }
                        """)
                .when().patch("/saveInvoicePersonalization/personalization/999999999/name")
                .then()
                .statusCode(404);
    }

    @Test
    void renamePersonalization_success_updatesOnlyTheDisplayName() {
        Response userResponse = createUser("Renamer", "renamer@example.com", "Renamer Company");
        long personalizationId = userResponse.jsonPath().getLong("personalizationList[0].id");

        given()
                .contentType("application/json")
                .body("""
                        { "name": "My Custom Label" }
                        """)
                .when().patch("/saveInvoicePersonalization/personalization/" + personalizationId + "/name")
                .then()
                .statusCode(204);

        given()
                .when().get("/saveInvoicePersonalization/personalization/" + personalizationId)
                .then()
                .statusCode(200)
                .body("companyDto.name", is("Renamer Company")); // company untouched by rename
    }
}
