package at.bmd.endpoints;

import at.bmd.repository.UserRepository;
import at.bmd.support.UserFixtures;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;

@QuarkusTest
class UserAPITest {

    @Inject
    UserRepository userRepository;

    @BeforeEach
    @Transactional
    void clearUsers() {
        userRepository.listAll().forEach(userRepository::delete);
    }

    private static String userJson(String name, String email, String accentColor) {
        return UserFixtures.userJson(name, email, accentColor, "BMD Systemhaus GesmbH");
    }

    @Test
    void createUserWithPersonalization_persistsUserAndStarterPersonalization() {
        given()
                .contentType("application/json")
                .body(userJson("Miriam Muster", "miriam@example.com", "#ff0000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200)
                .body("id", notNullValue())
                .body("name", is("Miriam Muster"))
                .body("email", is("miriam@example.com"))
                .body("personalizationList.size()", is(1))
                .body("personalizationList[0].id", notNullValue())
                .body("personalizationList[0].personalizationCashRegisterId", notNullValue())
                .body("personalizationList[0].accentColor", is("#ff0000"))
                .body("personalizationList[0].company.name", is("BMD Systemhaus GesmbH"))
                .body("personalizationList[0].company.city", is("Steyr"));
    }

    @Test
    void createUserWithPersonalization_duplicateEmail_isRejected() {
        given()
                .contentType("application/json")
                .body(userJson("Duplicate One", "duplicate@example.com", "#000000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200);

        given()
                .contentType("application/json")
                .body(userJson("Duplicate Two", "duplicate@example.com", "#111111"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(409);
    }

    @Test
    void login_withMatchingNameAndEmail_returnsTheUser() {
        given()
                .contentType("application/json")
                .body(userJson("Login Tester", "login-tester@example.com", "#ff701a"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200);

        given()
                .queryParam("name", "Login Tester")
                .queryParam("email", "login-tester@example.com")
                .when().get("/userPersonalization/login")
                .then()
                .statusCode(200)
                .body("name", is("Login Tester"))
                .body("email", is("login-tester@example.com"));
    }

    @Test
    void login_withMismatchedName_isRejected() {
        given()
                .contentType("application/json")
                .body(userJson("Real Name", "mismatch@example.com", "#ff701a"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200);

        given()
                .queryParam("name", "Wrong Name")
                .queryParam("email", "mismatch@example.com")
                .when().get("/userPersonalization/login")
                .then()
                .statusCode(404);
    }

    @Test
    void login_withUnknownEmail_isRejected() {
        given()
                .queryParam("name", "Nobody")
                .queryParam("email", "nobody@example.com")
                .when().get("/userPersonalization/login")
                .then()
                .statusCode(404);
    }

    @Test
    void getPersonalizationsByEmailAndId_withMatchingEmail_returnsPersonalizations() {
        long userId = given()
                .contentType("application/json")
                .body(userJson("Getter", "getter-by-id@example.com", "#ff0000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200)
                .extract().jsonPath().getLong("id");

        given()
                .when().get("/userPersonalization/userPersonalization/" + userId + "/getter-by-id@example.com")
                .then()
                .statusCode(200)
                .body("size()", is(1))
                .body("[0].company.name", is("BMD Systemhaus GesmbH"));
    }

    @Test
    void getPersonalizationsByEmailAndId_withMismatchedEmail_returnsNotFound() {
        long userId = given()
                .contentType("application/json")
                .body(userJson("Getter Two", "getter-two@example.com", "#ff0000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200)
                .extract().jsonPath().getLong("id");

        given()
                .when().get("/userPersonalization/userPersonalization/" + userId + "/wrong@example.com")
                .then()
                .statusCode(404);
    }

    @Test
    void getPersonalizationsByEmailAndId_unknownId_returnsNotFound() {
        given()
                .when().get("/userPersonalization/userPersonalization/999999999/nobody@example.com")
                .then()
                .statusCode(404);
    }

    @Test
    void listUsers_includesEveryCreatedUserAsSummary() {
        given()
                .contentType("application/json")
                .body(userJson("Summary User", "summary-user@example.com", "#ff0000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200);

        given()
                .when().get("/userPersonalization/users")
                .then()
                .statusCode(200)
                .body("email", hasItem("summary-user@example.com"))
                .body("name", hasItem("Summary User"));
    }

    @Test
    void listPersonalizationsForUser_returnsOverviewWithCashRegisterIdAndCompanyAddress() {
        long userId = given()
                .contentType("application/json")
                .body(userJson("Overview User", "overview-user@example.com", "#ff0000"))
                .when().post("/userPersonalization/saveUser")
                .then()
                .statusCode(200)
                .extract().jsonPath().getLong("id");

        given()
                .when().get("/userPersonalization/" + userId + "/personalizations")
                .then()
                .statusCode(200)
                .body("size()", is(1))
                .body("[0].personalizationCashRegisterId", notNullValue())
                .body("[0].company.name", is("BMD Systemhaus GesmbH"))
                .body("[0].company.city", is("Steyr"));
    }

    @Test
    void listPersonalizationsForUser_unknownUserId_returnsNotFound() {
        given()
                .when().get("/userPersonalization/999999999/personalizations")
                .then()
                .statusCode(404);
    }
}
