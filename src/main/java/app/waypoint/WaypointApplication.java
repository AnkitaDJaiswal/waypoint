package app.waypoint;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Waypoint: a private, local-only life planner.
 *
 * <p>All personal data lives in a data folder outside the code (default {@code ~/Waypoint/data}),
 * so the code can be shared publicly while each person keeps their own database.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class WaypointApplication {

    public static void main(String[] args) {
        SpringApplication.run(WaypointApplication.class, args);
    }
}
