package app.waypoint.backup;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class RestoreOnStartupTests {

    @Test
    void swapsInPendingBackupAndKeepsTheOldDatabase(@TempDir Path dir) throws Exception {
        Files.writeString(dir.resolve("waypoint.db"), "old");
        Files.writeString(dir.resolve(RestoreOnStartup.PENDING), "new");

        assertThat(RestoreOnStartup.apply(dir)).isTrue();

        assertThat(Files.readString(dir.resolve("waypoint.db"))).isEqualTo("new");
        assertThat(Files.exists(dir.resolve(RestoreOnStartup.PENDING))).isFalse();
        try (var kept = Files.list(dir.resolve("backups"))) {
            Path old = kept.findFirst().orElseThrow();
            assertThat(old.getFileName().toString()).startsWith("waypoint-before-restore-");
            assertThat(Files.readString(old)).isEqualTo("old");
        }
    }

    @Test
    void doesNothingWithoutPendingBackup(@TempDir Path dir) {
        assertThat(RestoreOnStartup.apply(dir)).isFalse();
    }
}
