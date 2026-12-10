package app.waypoint;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/** Guards against personal data ever being committed to the public repository. */
class DataSafetyTests {

    @Test
    void gitIgnoreExcludesDatabasesAndLocalDataFolders() throws IOException {
        String gitignore = Files.readString(Path.of(".gitignore"));
        assertThat(gitignore).contains("*.db", "*.db-journal", "*.db-wal", "/data/", ".env");
    }

    @Test
    void defaultDataFolderIsOutsideTheCodeFolder() throws IOException {
        String props = Files.readString(Path.of("src/main/resources/application.properties"));
        assertThat(props).contains("waypoint.data-dir=${WAYPOINT_DATA_DIR:${user.home}/Waypoint/data}");
    }
}
