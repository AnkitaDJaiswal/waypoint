package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * In plain words: the notebook margin where we write "carried to Week 3" next to an unfinished task.
 *
 * <p>Each row of the {@code week_carry} table remembers one decision the owner made about one unfinished task:
 * which week it came from, and which week it went to (or none, when she left it in the Backlog Tasks List).
 * A past week reads these rows so it can still show what happened to its unfinished tasks.
 */
@Component
class WeekCarries {

    /**
     * One decision about one task.
     *
     * @param taskId   the task
     * @param fromWeek the week it was not finished in, such as "2026-W50"
     * @param toWeek   the week it was carried to, or null when it was left in the Backlog Tasks List
     */
    record Carry(long taskId, String fromWeek, String toWeek) {
    }

    private final JdbcTemplate jdbc;

    WeekCarries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    void record(long taskId, String fromWeek, String toWeek, LocalDate on) {
        jdbc.update("insert into week_carry (task_id, from_week, to_week, carried_on) values (?, ?, ?, ?)",
                taskId, fromWeek, toWeek, on.toString());
    }

    /** Every decision about tasks that came from one of these weeks, oldest first. */
    List<Carry> fromWeeks(List<String> weeks) {
        if (weeks.isEmpty()) {
            return List.of();
        }
        String marks = String.join(",", weeks.stream().map(w -> "?").toList());
        return jdbc.query("select task_id, from_week, to_week from week_carry where from_week in (" + marks + ")"
                + " order by id", (rs, i) -> new Carry(rs.getLong(1), rs.getString(2), rs.getString(3)),
                weeks.toArray());
    }
}
