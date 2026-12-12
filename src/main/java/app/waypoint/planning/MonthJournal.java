package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * In plain words: the month's diary corner. Keeps the "How was your month?" stars (1 to 5)
 * and an optional one-line note, the same way {@link DayJournal} does for a single day.
 */
@Component
class MonthJournal {

    static final int MAX_STARS = 5;
    static final int MAX_NOTE = 280;

    private final JdbcTemplate jdbc;
    private final Clock clock;

    MonthJournal(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    Integer ratingFor(YearMonth month) {
        List<Integer> stars = jdbc.queryForList("select stars from month_rating where month = ?", Integer.class, month.toString());
        return stars.isEmpty() ? null : stars.getFirst();
    }

    /** Saves the rating, or clears it when {@code stars} is null. */
    void setRating(YearMonth month, Integer stars) {
        if (stars == null) {
            jdbc.update("delete from month_rating where month = ?", month.toString());
            return;
        }
        if (stars < 1 || stars > MAX_STARS) {
            throw new IllegalArgumentException("Pick 1 to " + MAX_STARS + " stars");
        }
        jdbc.update("""
                insert into month_rating (month, stars, rated_at) values (?, ?, ?)
                on conflict (month) do update set stars = excluded.stars, rated_at = excluded.rated_at""",
                month.toString(), stars, now());
    }

    String noteFor(YearMonth month) {
        List<String> text = jdbc.queryForList("select text from month_note where month = ?", String.class, month.toString());
        return text.isEmpty() ? null : text.getFirst();
    }

    /** Saves the month's one-line note, or clears it when the text is blank. */
    void setNote(YearMonth month, String text) {
        String clean = text == null ? "" : text.strip().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            jdbc.update("delete from month_note where month = ?", month.toString());
            return;
        }
        if (clean.length() > MAX_NOTE) {
            throw new IllegalArgumentException("Keep it to one line (" + MAX_NOTE + " characters at most)");
        }
        jdbc.update("""
                insert into month_note (month, text, updated_at) values (?, ?, ?)
                on conflict (month) do update set text = excluded.text, updated_at = excluded.updated_at""",
                month.toString(), clean, now());
    }

    private String now() {
        return LocalDateTime.now(clock).withNano(0).toString();
    }
}
