package at.bmd.support;

// shared request-body builder for the /userPersonalization/saveUser endpoint, used by
// UserAPITest and PersonalizationAPITest (which needs an existing user to attach
// personalizations to)
public class UserFixtures {

    public static String userJson(String name, String email, String accentColor, String companyName) {
        return """
                {
                  "name": "%s",
                  "email": "%s",
                  "accentColor": "%s",
                  "company": {
                    "name": "%s",
                    "street": "Sierninger Straße",
                    "houseNumber": "190",
                    "city": "Steyr",
                    "postalCode": "4400",
                    "country": "Österreich"
                  }
                }
                """.formatted(name, email, accentColor, companyName);
    }
}
