package at.bmd.startup;

import io.quarkus.arc.profile.IfBuildProfile;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import javax.sql.DataSource;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Statement;

// Hibernate only auto-runs import.sql when the schema itself gets (re)created (create/drop-and-create).
// This app uses schema-management.strategy=update against a persistent Postgres database on purpose, so
// existing data survives restarts - which means Hibernate never triggers the load script. Running it here
// manually via plain JDBC (the Postgres driver executes a whole ;-separated script in one call) gets the
// same seeding/self-healing behaviour regardless of schema-generation mode. Dev-only: in %test the schema
// is dropped and recreated every run, so Hibernate's native import.sql loading already applies there.
@ApplicationScoped
@IfBuildProfile("dev")
public class ImportScriptRunner {

    private static final Logger LOG = Logger.getLogger(ImportScriptRunner.class);

    @Inject
    DataSource dataSource;

    void onStart(@Observes StartupEvent event) {
        try (InputStream in = getClass().getResourceAsStream("/import.sql")) {
            if (in == null) {
                LOG.warn("import.sql not found on classpath, skipping demo/test data seeding");
                return;
            }
            String script = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            try (Connection connection = dataSource.getConnection();
                 Statement statement = connection.createStatement()) {
                statement.execute(script);
            }
            LOG.info("import.sql applied");
        } catch (Exception e) {
            LOG.error("Failed to apply import.sql", e);
        }
    }
}
