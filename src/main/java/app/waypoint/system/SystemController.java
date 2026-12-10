package app.waypoint.system;

import java.nio.file.Path;
import org.springframework.boot.info.BuildProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Basic facts about this installation, shown in Settings and used to check the app is running. */
@RestController
@RequestMapping("/api/system")
class SystemController {

    private final WaypointProperties properties;
    private final JdbcTemplate jdbc;
    private final ObjectProvider<BuildProperties> build;
    private final ActivityStreak activity;

    SystemController(WaypointProperties properties, JdbcTemplate jdbc, ObjectProvider<BuildProperties> build,
            ActivityStreak activity) {
        this.properties = properties;
        this.jdbc = jdbc;
        this.build = build;
        this.activity = activity;
    }

    /** Days in a row on which you added or changed something in the app. */
    @GetMapping("/streak")
    ActivityStreak.Streak streak() {
        return activity.streak();
    }

    @GetMapping("/info")
    SystemInfo info() {
        Integer schemaVersion = jdbc.queryForObject(
                "select max(cast(version as integer)) from flyway_schema_history where success = 1", Integer.class);
        BuildProperties b = build.getIfAvailable();
        return new SystemInfo(
                "Waypoint",
                b != null ? b.getVersion() : "dev",
                Path.of(properties.dataDir()).toAbsolutePath().toString(),
                schemaVersion == null ? 0 : schemaVersion);
    }

    record SystemInfo(String name, String version, String dataDir, int schemaVersion) {
    }
}
