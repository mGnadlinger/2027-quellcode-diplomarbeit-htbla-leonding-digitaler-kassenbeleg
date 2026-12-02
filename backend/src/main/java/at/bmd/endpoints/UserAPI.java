package at.bmd.endpoints;

import at.bmd.models.Personalization;
import at.bmd.models.User;
import at.bmd.models.dto.CompanyAddressDto;
import at.bmd.models.dto.PersonalizationOverviewDto;
import at.bmd.models.dto.UserDto;
import at.bmd.models.dto.UserSummaryDto;
import at.bmd.repository.UserRepository;
import jakarta.inject.Inject;
import jakarta.persistence.PersistenceException;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.util.ArrayList;
import java.util.List;

@Path("/userPersonalization")
public class UserAPI {

    private static final Logger LOG = Logger.getLogger(UserAPI.class);

    @Inject
    UserRepository userRepository;

    // creates a User together with a starter Personalization holding the given company/accentColor data;
    // the remaining Personalization fields (custom elements, show-flags) get defaults here and are
    // meant to be adjusted later via the existing personalization editing flow
    @POST
    @Path("/saveUser")
    @Transactional
    @Consumes(MediaType.APPLICATION_JSON)
    public User createUserWithPersonalization(UserDto userDto) {

        if (userDto == null) {
            LOG.warn("createUserWithPersonalization called without a request body");
            throw new WebApplicationException("no user data provided", Response.Status.BAD_REQUEST);
        }

        Personalization personalization = new Personalization();
        personalization.setCompany(userDto.company());
        // brand-new user, so this is always their first personalization for this company name
        personalization.setName(userDto.company().getName() + " Design1");
        personalization.setAccentColor(userDto.accentColor());
        personalization.setCustomElementsList(new ArrayList<>());
        personalization.setShow_invoicePosition(true);
        personalization.setShow_unitPrice(true);
        personalization.setShow_taxLetter(true);

        User user = new User();
        user.setName(userDto.name());
        user.setEmail(userDto.email());
        user.setPersonalizationList(new ArrayList<>(List.of(personalization)));

        try {
            userRepository.persist(user);
        } catch (PersistenceException e) {
            LOG.errorf(e, "Failed to persist user with email=%s", user.getEmail());
            throw new WebApplicationException("could not save user, please retry", e, Response.Status.CONFLICT);
        } catch (RuntimeException e) {
            LOG.errorf(e, "Unexpected error while saving user with email=%s", user.getEmail());
            throw new WebApplicationException("could not save user: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        LOG.infof("User created with id=%s, email=%s", user.getId(), user.getEmail());

        return user;
    }


    // returns the User (with its personalizations) identified by id, only if email matches too
    @GET
    @Path("/userPersonalization/{id}/{email}")
    public List<Personalization> getPersonalizationsByEmailAndId(@PathParam("id") Long id, @PathParam("email") String email) {

        User user = userRepository.findById(id);

        if (user == null || !user.getEmail().equals(email)) {
            LOG.warnf("getPersonalizationsByEmailAndId: no matching user for id=%s, email=%s", id, email);
            throw new WebApplicationException("user not found", Response.Status.NOT_FOUND);
        }

        // force-load the lazy collections before the transaction closes (and with it the Hibernate session)
        user.getPersonalizationList().forEach(p -> p.getCustomElementsList().size());

        return user.getPersonalizationList();
    }


    // list all users as id + name + email, used by the frontend to resolve "the current user" until a
    // real login flow exists (see feature/login)
    @GET
    @Path("/users")
    public List<UserSummaryDto> listUsers() {
        return userRepository.listAll().stream()
                .map(u -> new UserSummaryDto(u.getId(), u.getName(), u.getEmail()))
                .toList();
    }


    // "sign in" without a password: identifies an existing account purely by name + email matching
    // exactly (case-insensitive on the name). This is a deliberate placeholder until real credential
    // based authentication exists (see feature/login).
    @GET
    @Path("/login")
    public UserSummaryDto login(@QueryParam("name") String name, @QueryParam("email") String email) {

        if (name == null || name.isBlank() || email == null || email.isBlank()) {
            throw new WebApplicationException("name and email are required", Response.Status.BAD_REQUEST);
        }

        User user = userRepository.findByEmail(email.trim());

        if (user == null || !user.getName().equalsIgnoreCase(name.trim())) {
            LOG.warnf("login: no matching account for name=%s, email=%s", name, email);
            throw new WebApplicationException("no matching account found", Response.Status.NOT_FOUND);
        }

        return new UserSummaryDto(user.getId(), user.getName(), user.getEmail());
    }


    // list every personalization belonging to this user (id, cash-register code, company name+address),
    // including ones without any invoices yet - used by the invoice overview page so a freshly created
    // personalization is visible (and its cash-register code copyable) before the first invoice comes in
    @GET
    @Path("/{userId}/personalizations")
    @Transactional
    public List<PersonalizationOverviewDto> listPersonalizationsForUser(@PathParam("userId") Long userId) {

        User user = userRepository.findById(userId);

        if (user == null) {
            LOG.warnf("listPersonalizationsForUser: no user found for userId=%s", userId);
            throw new WebApplicationException("user not found", Response.Status.NOT_FOUND);
        }

        return user.getPersonalizationList().stream()
                .map(p -> new PersonalizationOverviewDto(
                        p.getId(),
                        p.getPersonalizationCashRegisterId(),
                        p.getName(),
                        new CompanyAddressDto(
                                p.getCompany().getName(),
                                p.getCompany().getStreet(),
                                p.getCompany().getHouseNumber(),
                                p.getCompany().getCity(),
                                p.getCompany().getPostalCode(),
                                p.getCompany().getCountry()
                        )
                ))
                .toList();
    }

}
