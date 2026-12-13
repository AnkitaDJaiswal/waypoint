package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * In plain words: the shelf for priority lists: the top 5 for each week ({@code week_priority}) and
 * top 3 for each day ({@code day_priority}).
 *
 * <p>A priority list is just "which tasks, in which order", so it is kept in its own small table
 * rather than on the task. That lets one task be in a week's top 5 and a day's top 3 at the same time.
 * This class only stores lists; the limits are checked by {@link PriorityService} before anything is saved.
 */
@Component
class Priorities {

    /** At most this many priorities in a week. */
    static final int WEEK_LIMIT = 5;
    /** At most this many priorities on a day. */
    static final int DAY_LIMIT = 3;

    private final JdbcTemplate jdbc;

    Priorities(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The week's top 5 task ids, first to last. */
    List<Long> forWeek(String week) {
        return jdbc.queryForList("select task_id from week_priority where week = ? order by position", Long.class, week);
    }

    /** The day's top 3 task ids, first to last. */
    List<Long> forDay(LocalDate day) {
        return jdbc.queryForList("select task_id from day_priority where day = ? order by position", Long.class,
                day.toString());
    }

    /** Every task that was in some day's top 3 during the given week (Monday to Sunday), each once. */
    List<Long> dayPrioritiesInWeek(String week) {
        LocalDate monday = Calendar.mondayOf(week);
        return jdbc.queryForList("select distinct task_id from day_priority where day between ? and ? order by task_id",
                Long.class, monday.toString(), monday.plusDays(6).toString());
    }

    /** Replaces the week's list with these ids, in this order. */
    void setWeek(String week, List<Long> taskIds) {
        jdbc.update("delete from week_priority where week = ?", week);
        for (int i = 0; i < taskIds.size(); i++) {
            jdbc.update("insert into week_priority (week, task_id, position) values (?, ?, ?)", week, taskIds.get(i), i + 1);
        }
    }

    /** Replaces the day's list with these ids, in this order. */
    void setDay(LocalDate day, List<Long> taskIds) {
        jdbc.update("delete from day_priority where day = ?", day.toString());
        for (int i = 0; i < taskIds.size(); i++) {
            jdbc.update("insert into day_priority (day, task_id, position) values (?, ?, ?)", day.toString(),
                    taskIds.get(i), i + 1);
        }
    }

    /**
     * After a move, takes the task off every priority list it no longer belongs to. It may stay in the list of
     * {@code week} and of {@code day}; pass null to take it off every week's or every day's list.
     */
    void keepOnlyIn(long taskId, String week, LocalDate day) {
        jdbc.update("delete from week_priority where task_id = ? and (? is null or week <> ?)", taskId, week, week);
        String dayText = day == null ? null : day.toString();
        jdbc.update("delete from day_priority where task_id = ? and (? is null or day <> ?)", taskId, dayText, dayText);
    }
}
