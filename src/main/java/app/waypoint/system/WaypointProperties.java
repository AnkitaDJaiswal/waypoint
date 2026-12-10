package app.waypoint.system;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under {@code waypoint.*}.
 *
 * @param dataDir the folder that holds the database and, later, images and exports
 */
@ConfigurationProperties(prefix = "waypoint")
public record WaypointProperties(String dataDir) {
}
