package at.bmd.endpoints;

import at.bmd.models.Invoice;
import at.bmd.models.Personalization;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.PersonalizationRepository;
import at.bmd.service.InvoiceEventService;
import jakarta.inject.Inject;
import jakarta.persistence.PersistenceException;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;


// first step of the "save invoice and create QR-Code" workflow (see InvoiceQRCodeAPI, InvoiceUrlAPI):
// receives the invoice XML sent by the cash register and persists it
@Path("/saveInvoiceAndCreateQRCode")
public class InvoiceAPI {

    private static final Logger LOG = Logger.getLogger(InvoiceAPI.class);

    @Inject
    InvoiceRepository invoiceRepository;

    @Inject
    PersonalizationRepository personalizationRepository;

    @Inject
    InvoiceEventService invoiceEventService;


    // save a newly submitted invoice; id/publicId are always regenerated server-side, ignoring any values the caller sent
    @POST
    @Path("/invoice")
    @Transactional
    @Consumes(MediaType.APPLICATION_JSON)

    public Invoice createInvoice(Invoice newInvoice) {

        // RKSV tax letters (as printed on the receipt) mapped to their tax rate in percent.
        // A/B/C/D are Austria's standard VAT rates (20/10/0/13%); H and F are commonly used
        // for the reduced accommodation rate (19%, valid in Jungholz/Mittelberg) and the
        // Gastro/Kultur rate (4.9%, Corona relief rate for restaurants and cultural events).
        // If an item's taxRate matches none of these, createInvoice rejects the request below
        // instead of persisting an item with no tax letter.
        Map<Character, Double> taxes = new HashMap<>();
        taxes.put('A', 20.0);
        taxes.put('H', 19.0);
        taxes.put('D', 13.0);
        taxes.put('B', 10.0);
        taxes.put('F', 4.9);
        taxes.put('C', 0.0);

        if (newInvoice == null) {
            LOG.warn("createInvoice called without a request body");
            throw new WebApplicationException("no invoice data provided", Response.Status.BAD_REQUEST);
        }

        if (newInvoice.getItems() == null) {
            LOG.warn("createInvoice called without an items list");
            throw new WebApplicationException("no items provided", Response.Status.BAD_REQUEST);
        }

        AtomicInteger invoicePosition = new AtomicInteger(1);

        newInvoice.getItems().forEach(item -> {
            if (item.getTaxRate() == null) {
                LOG.warnf("createInvoice: item articleNumber=%s is missing taxRate", item.getArticleNumber());
                throw new WebApplicationException(
                        "Item " + item.getArticleNumber() + " is missing taxRate", Response.Status.BAD_REQUEST);
            }

            Character taxLetter = taxes.entrySet().stream()
                    .filter(e -> Math.abs(e.getValue() - item.getTaxRate()) < 0.01)
                    .map(Map.Entry::getKey)
                    .findFirst()
                    .orElse(null);

            if (taxLetter == null) {
                LOG.warnf("createInvoice: no matching tax letter found for taxRate=%s on item articleNumber=%s",
                        item.getTaxRate(), item.getArticleNumber());
                throw new WebApplicationException(
                        "No matching tax letter found for taxRate=" + item.getTaxRate()
                                + " on item " + item.getArticleNumber(),
                        Response.Status.BAD_REQUEST);
            }

            item.setTaxLetter(taxLetter);
            item.setInvoicePosition(invoicePosition.getAndIncrement());
        });

        newInvoice.setId(null);
        newInvoice.setPublicId(UUID.randomUUID());

        if (newInvoice.getPersonalizationCashRegisterId() == null) {
            LOG.warn("createInvoice called without a personalizationCashRegisterId");
            throw new WebApplicationException("no personalizationCashRegisterId provided", Response.Status.BAD_REQUEST);
        }

        Personalization personalization = personalizationRepository
                .find("personalizationCashRegisterId", newInvoice.getPersonalizationCashRegisterId())
                .firstResult();

        if (personalization == null) {
            LOG.warnf("createInvoice: no personalization found for personalizationCashRegisterId=%s",
                    newInvoice.getPersonalizationCashRegisterId());
            throw new WebApplicationException("no personalization found for the given code", Response.Status.BAD_REQUEST);
        }

        newInvoice.setPersonalizationId(personalization.getId());

        try {
            invoiceRepository.persist(newInvoice);
        } catch (PersistenceException e) {
            LOG.errorf(e, "Failed to persist invoice with publicId=%s", newInvoice.getPublicId());
            throw new WebApplicationException("could not save invoice, please retry", e, Response.Status.CONFLICT);
        } catch (RuntimeException e) {
            LOG.errorf(e, "Unexpected error while saving invoice with publicId=%s", newInvoice.getPublicId());
            throw new WebApplicationException("could not save invoice: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        LOG.infof("Invoice created with publicId=%s", newInvoice.getPublicId());

        invoiceEventService.notifyInvoiceCreated();

        return newInvoice;

    }
}
