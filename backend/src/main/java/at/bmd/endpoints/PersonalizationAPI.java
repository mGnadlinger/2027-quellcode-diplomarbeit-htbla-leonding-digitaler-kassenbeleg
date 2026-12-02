package at.bmd.endpoints;

import at.bmd.models.Personalization;
import at.bmd.models.User;
import at.bmd.models.dto.PersonalizationDto;
import at.bmd.models.dto.PersonalizationFrontendDto;
import at.bmd.models.dto.PersonalizationSummaryDto;
import at.bmd.models.dto.RenamePersonalizationDto;
import at.bmd.repository.PersonalizationRepository;
import at.bmd.repository.UserRepository;
import at.bmd.service.PersonalizationDtoService;
import jakarta.inject.Inject;
import jakarta.persistence.PersistenceException;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.util.List;
import java.util.UUID;

@Path("/saveInvoicePersonalization")
public class PersonalizationAPI {

    private static final Logger LOG = Logger.getLogger(PersonalizationAPI.class);

    @Inject
    PersonalizationRepository personalizationRepository;

    @Inject
    UserRepository userRepository;

    @Inject
    PersonalizationDtoService personalizationDtoService;

    // list all personalizations as id + company name, for populating a selection dropdown
    @GET
    @Path("/personalization")
    public List<PersonalizationSummaryDto> listPersonalizations() {
        return personalizationRepository.listAll().stream()
                .map(p -> new PersonalizationSummaryDto(p.getId(), p.getCompany().getName()))
                .toList();
    }

    // full data (incl. base64 logo/custom-element images) for a single personalization - used to
    // populate the customize form when the user picks one of their existing personalizations to edit
    @GET
    @Path("/personalization/{id}")
    public PersonalizationDto getPersonalization(@PathParam("id") Long id) {
        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);
        if (dto == null) {
            LOG.warnf("getPersonalization: no personalization found for id=%s", id);
            throw new WebApplicationException("personalization not found", Response.Status.NOT_FOUND);
        }
        return dto;
    }


    // save a newly submitted personalization
    @POST
    @Path("/personalization")
    @Transactional
    @Consumes(MediaType.APPLICATION_JSON)
    public Personalization createPersonalization(PersonalizationFrontendDto personalizationDto) {

        if (personalizationDto == null) {
            LOG.warn("createPersonalization called without a request body");
            throw new WebApplicationException("no personalization data provided", Response.Status.BAD_REQUEST);
        }

        if (personalizationDto.userId() == null) {
            LOG.warn("createPersonalization called without a userId");
            throw new WebApplicationException("no userId provided", Response.Status.BAD_REQUEST);
        }

        User user = userRepository.findById(personalizationDto.userId());
        if (user == null) {
            LOG.warnf("createPersonalization: no user found for userId=%s", personalizationDto.userId());
            throw new WebApplicationException("user not found", Response.Status.NOT_FOUND);
        }

        // Auto-generate a display name distinguishing multiple personalizations for the same
        // company, e.g. "Acme Inc Design1", "Acme Inc Design2". This count is only taken at
        // creation time (not kept in sync by renamePersonalization/updatePersonalization), and
        // isn't transactionally safe against concurrent creations for the same company/user -
        // a race could produce two personalizations with the same generated name.
        String companyName = personalizationDto.company().getName();
        long sameCompanyNameCount = user.getPersonalizationList().stream()
                .filter(p -> companyName != null && companyName.equals(p.getCompany().getName()))
                .count();

        Personalization personalization = new Personalization();
        personalization.setPersonalizationCashRegisterId(UUID.randomUUID());
        personalization.setCompany(personalizationDto.company());
        personalization.setName(companyName + " Design" + (sameCompanyNameCount + 1));
        personalization.setAccentColor(personalizationDto.accentColor());
        personalization.setCustomElementsList(personalizationDto.customElementsList());
        personalization.setShow_invoicePosition(personalizationDto.show_invoicePosition());
        personalization.setShow_unitPrice(personalizationDto.show_unitPrice());
        personalization.setShow_taxLetter(personalizationDto.show_taxLetter());

        try {
            personalizationRepository.persist(personalization);
            user.getPersonalizationList().add(personalization);
        } catch (PersistenceException e) {
            LOG.errorf(e, "Failed to persist personalization");
            throw new WebApplicationException("could not save personalization, please retry", e, Response.Status.CONFLICT);
        } catch (RuntimeException e) {
            LOG.errorf(e, "Unexpected error while saving personalization");
            throw new WebApplicationException("could not save personalization: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        LOG.infof("Personalization created with id=%s for userId=%s", personalization.getId(), user.getId());

        return personalization;

    }

    // updates an existing personalization in place - used when the user edits one of their
    // already-saved personalizations from the customize page instead of creating a new one
    @PUT
    @Path("/personalization/{id}")
    @Transactional
    @Consumes(MediaType.APPLICATION_JSON)
    public Personalization updatePersonalization(@PathParam("id") Long id, PersonalizationFrontendDto personalizationDto) {

        if (personalizationDto == null) {
            LOG.warn("updatePersonalization called without a request body");
            throw new WebApplicationException("no personalization data provided", Response.Status.BAD_REQUEST);
        }

        Personalization personalization = personalizationRepository.findById(id);
        if (personalization == null) {
            LOG.warnf("updatePersonalization: no personalization found for id=%s", id);
            throw new WebApplicationException("personalization not found", Response.Status.NOT_FOUND);
        }

        personalization.setCompany(personalizationDto.company());
        personalization.setAccentColor(personalizationDto.accentColor());
        personalization.setCustomElementsList(personalizationDto.customElementsList());
        personalization.setShow_invoicePosition(personalizationDto.show_invoicePosition());
        personalization.setShow_unitPrice(personalizationDto.show_unitPrice());
        personalization.setShow_taxLetter(personalizationDto.show_taxLetter());

        try {
            personalizationRepository.getEntityManager().flush();
        } catch (PersistenceException e) {
            LOG.errorf(e, "Failed to update personalization id=%s", id);
            throw new WebApplicationException("could not update personalization, please retry", e, Response.Status.CONFLICT);
        }

        LOG.infof("Personalization id=%s updated", personalization.getId());

        return personalization;
    }

    // renames a personalization's display label only - used for the inline double-click-to-rename
    // on the customize page, kept separate from updatePersonalization so it doesn't require
    // resending the whole form (logo, company, custom elements, ...) just to change the label
    @PATCH
    @Path("/personalization/{id}/name")
    @Transactional
    @Consumes(MediaType.APPLICATION_JSON)
    public void renamePersonalization(@PathParam("id") Long id, RenamePersonalizationDto body) {

        if (body == null || body.name() == null || body.name().isBlank()) {
            LOG.warn("renamePersonalization called without a non-blank name");
            throw new WebApplicationException("name must not be blank", Response.Status.BAD_REQUEST);
        }

        Personalization personalization = personalizationRepository.findById(id);
        if (personalization == null) {
            LOG.warnf("renamePersonalization: no personalization found for id=%s", id);
            throw new WebApplicationException("personalization not found", Response.Status.NOT_FOUND);
        }

        personalization.setName(body.name().trim());

        LOG.infof("Personalization id=%s renamed to '%s'", id, personalization.getName());
    }
}
