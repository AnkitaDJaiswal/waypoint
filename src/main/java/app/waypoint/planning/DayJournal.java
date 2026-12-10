package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Saves and loads the day's reflections: the "How was your day?" rating (1 to 5 stars, table {@code day_rating})
 * and the optional one-line note (table {@code day_note}).
 *
 * <p>In plain words: storage only. It checks that a value is well formed (stars 1 to 5, a note of one line);
 * the rule about which days may be rated lives in {@link DayReflectionService}.
 */
@Component
class DayJournal {

    static final int MAX_STARS = 5;
    static final int MAX_NOTE = 280;

    private final JdbcTemplate jdbc;
    private final Clock clock;

    DayJournal(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** The day's stars, or null when the day isn't rated. */
    Integer ratingFor(LocalDate day) {
        List<Integer> stars = jdbc.queryForList("select stars from day_rating where day = ?", Integer.class, day.toString());
        return stars.isEmpty() ? null : stars.getFirst();
    }

    /** Saves the rating, or clears it when {@code stars} is null. */
    void setRating(LocalDate day, Integer stars) {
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

    /** The day's note, or null when there is none. */
    String noteFor(LocalDate day) {
        List<String> text = jdbc.queryForList("select text from day_note where day = ?", String.class, day.toString());
        return text.isEmpty() ? null : text.getFirst();
    }

    /** Saves the day's one-line note, or clears it when the text is blank. */
    void setNote(LocalDate day, String text) {
        String clean = text == null ? "" : text.strip().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            jdbc.update("delete from day_note where day = ?", day.toString());
            return;
        }
        if (clean.length() > MAX_NOTE) {
            throw new IllegalArgumentException("Keep it to one line (" + MAX_NOTE + " characters at most)");
        }
        jdbc.update("""
                insert into day_note (day, text, updated_at) values (?, ?, ?)
                on conflict (day) do update set text = excluded.text, updated_at = excluded.updated_at""",
                day.toString(), clean, LocalDateTime.now(clock).withNano(0).toString());
    }
}
