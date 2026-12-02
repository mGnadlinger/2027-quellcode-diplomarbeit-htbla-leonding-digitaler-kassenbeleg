package at.bmd.repository;

import at.bmd.models.Personalization;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

// personalization repository for persist, find, update..
@ApplicationScoped
public class PersonalizationRepository implements PanacheRepository<Personalization> {
}
