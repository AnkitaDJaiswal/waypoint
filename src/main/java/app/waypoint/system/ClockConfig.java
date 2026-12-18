package app.waypoint.system;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * One clock for "today", so tests can pin the date. Uses the Mac's own time zone.
 *
 * <p>For demos and screenshots only, {@code waypoint.fixed-date=2027-02-18} makes every day that date (at 9 am).
 * Normally it is not set, and the real date is used.
 */
@Configuration(proxyBeanMethods = false)
class ClockConfig {

    @Bean
    Clock clock(@Value("${waypoint.fixed-date:}") String fixedDate) {
        if (fixedDate == null || fixedDate.isBlank()) {
            return Clock.systemDefaultZone();
        }
        ZoneId zone = ZoneId.systemDefault();
        return Clock.fixed(LocalDate.parse(fixedDate).atTime(9, 0).atZone(zone).toInstant(), zone);
    }
}
