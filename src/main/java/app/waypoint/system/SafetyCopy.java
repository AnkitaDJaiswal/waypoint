package app.waypoint.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * In plain words: photocopies the whole database into the {@code backups} folder before something big happens to
 * it. Only the newest few copies of each kind are kept, so the folder doesn't grow for ever.
 */
@Component
public class SafetyCopy {

    static final int KEEP = 5;

    private final JdbcTemplate jdbc;
    private final Path backups;
    private final Clock clock;

    SafetyCopy(JdbcTemplate jdbc, WaypointProperties properties, Clock clock) {
        this.jdbc = jdbc;
        this.backups = Path.of(properties.dataDir()).resolve("backups");
        this.clock = clock;
    }

    /** @param reason part of the file name, such as "before-iphone-sync" */
    public void make(String reason) {
        try {
            Files.createDirectories(backups);
            String stamp = LocalDateTime.now(clock).format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
            Path copy = backups.resolve("waypoint-" + reason + "-" + stamp + ".db");
            if (Files.exists(copy)) {
                return; // one made this very second already
            }
            jdbc.execute("VACUUM INTO '" + copy.toAbsolutePath().toString().replace("'", "''") + "'");
            tidy("waypoint-" + reason + "-");
        } catch (IOException e) {
            throw new UncheckedIOException("Could not make a safety copy", e);
        }
    }

    private void tidy(String prefix) throws IOException {
        List<Path> copies;
        try (Stream<Path> files = Files.list(backups)) {
            copies = files.filter(f -> f.getFileName().toString().startsWith(prefix))
                    .sorted(Comparator.reverseOrder()).toList();
        }
        for (Path old : copies.stream().skip(KEEP).toList()) {
            Files.deleteIfExists(old);
        }
    }
}
