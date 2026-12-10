package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** "How was your day?" ratings, 1 to 5 stars, one per day. */
@Component
class DayRatings {

    static final int MAX_STARS = 5;

    private final JdbcTemplate jdbc;
    private final Clock clock;

    DayRatings(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    Integer forDay(LocalDate day) {
        List<Integer> stars = jdbc.queryForList("select stars from day_rating where day = ?", Integer.class, day.toString());
        return stars.isEmpty() ? null : stars.getFirst();
    }

    /** Saves the rating, or clears it when {@code stars} is null. */
    void set(LocalDate day, Integer stars) {
        if (stars == null) {
            jdbc.update("delete from day_rating where day = ?", day.toString());
            return;
        }
        if (stars < 1 || stars > MAX_STARS) {
            throw new IllegalArgumentException("Pick 1 to " + MAX_STARS + " stars");
        }
        jdbc.update("""
                insert into day_rating (day, stars, rated_at) values (?, ?, ?)
                on conflict (day) do update set stars = excluded.stars, rated_at = excluded.rated_at""",
                day.toString(), stars, LocalDateTime.now(clock).withNano(0).toString());
    }
}
