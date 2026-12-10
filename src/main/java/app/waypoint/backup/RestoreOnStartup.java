package app.waypoint.backup;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.EnvironmentAware;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * Swaps a staged backup in before the database opens. The database it replaces is moved to
 * {@code backups/} in the data folder, never deleted.
 */
@Configuration(proxyBeanMethods = false)
class RestoreOnStartup {

    static final String PENDING = "restore-pending.db";
    private static final Logger log = LoggerFactory.getLogger(RestoreOnStartup.class);

    /** Runs before any bean is created, so the swap happens before SQLite opens the file. */
    @Bean
    static BeanFactoryPostProcessor waypointRestoreOnStartup() {
        return new Applier();
    }

    private static final class Applier implements BeanFactoryPostProcessor, EnvironmentAware {
        private Environment environment;

        @Override
        public void setEnvironment(Environment environment) {
            this.environment = environment;
        }

        @Override
        public void postProcessBeanFactory(org.springframework.beans.factory.config.ConfigurableListableBeanFactory f) {
            if (apply(Path.of(environment.getRequiredProperty("waypoint.data-dir")))) {
                log.info("Restored your data from the backup you chose. The previous database is in the backups folder.");
            }
        }
    }

    static boolean apply(Path dataDir) {
        Path pending = dataDir.resolve(PENDING);
        if (!Files.exists(pending)) {
            return false;
        }
        try {
            Path live = dataDir.resolve("waypoint.db");
            if (Files.exists(live)) {
                Path backups = Files.createDirectories(dataDir.resolve("backups"));
                String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
                Files.move(live, backups.resolve("waypoint-before-restore-" + stamp + ".db"));
                for (String suffix : new String[] {"-wal", "-shm", "-journal"}) {
                    Files.deleteIfExists(dataDir.resolve("waypoint.db" + suffix));
                }
            }
            Files.move(pending, live, StandardCopyOption.ATOMIC_MOVE);
            return true;
        } catch (IOException e) {
            throw new UncheckedIOException("Could not restore the backup", e);
        }
    }
}
