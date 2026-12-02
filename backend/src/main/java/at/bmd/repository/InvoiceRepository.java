package at.bmd.repository;

import at.bmd.models.Invoice;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;

import java.util.UUID;

// invoice repository for persist, find, update..
@ApplicationScoped
public class InvoiceRepository implements PanacheRepository<Invoice> {

    // atomically increments viewCount in a single UPDATE statement (no read-modify-write race
    // between concurrent link opens); returns the number of rows updated (0 if publicId is unknown).
    // @Transactional here (rather than on the calling endpoint) ensures the transaction is committed
    // by the time this method returns, so callers can safely notify listeners of the new value
    // right after without them re-reading it before the commit lands.
    @Transactional
    public int incrementViewCount(UUID publicId) {
        return update("viewCount = viewCount + 1 where publicId = ?1", publicId);
    }

}