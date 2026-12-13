package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Ordered top-5 lists per week and top-3 lists per day. */
@Component
class Priorities {

    static final int WEEK_LIMIT = 5;
    static final int DAY_LIMIT = 3;

    private final JdbcTemplate jdbc;

    Priorities(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    List<Long> forWeek(String week) {
        return jdbc.queryForList("select task_id from week_priority where week = ? order by position", Long.class, week);
    }

    List<Long> forDay(LocalDate day) {
        return jdbc.queryForList("select task_id from day_priority where day = ? order by position", Long.class, day.toString());
    }

    /** Every task that was in some day's top 3 during the given week (Monday to Sunday), each once. */
    List<Long> dayPrioritiesInWeek(String week) {
        LocalDate monday = Calendar.mondayOf(week);
        return jdbc.queryForList("select distinct task_id from day_priority where day between ? and ? order by task_id",
                Long.class, monday.toString(), monday.plusDays(6).toString());
    }

    void setWeek(String week, List<Long> taskIds) {
        jdbc.update("delete from week_priority where week = ?", week);
        for (int i = 0; i < taskIds.size(); i++) {
            jdbc.update("insert into week_priority (week, task_id, position) values (?, ?, ?)", week, taskIds.get(i), i + 1);
        }
    }

    void setDay(LocalDate day, List<Long> taskIds) {
        jdbc.update("delete from day_priority where day = ?", day.toString());
        for (int i = 0; i < taskIds.size(); i++) {
            jdbc.update("insert into day_priority (day, task_id, position) values (?, ?, ?)", day.toString(), taskIds.get(i), i + 1);
        }
    }

    /** A task that leaves a week or day also leaves that week's or day's priority list. */
    void removeTaskFromWeeksOtherThan(long taskId, String keepWeek) {
        jdbc.update("delete from week_priority where task_id = ? and (? is null or week <> ?)", taskId, keepWeek, keepWeek);
    }

    void removeTaskFromDaysOtherThan(long taskId, LocalDate keepDay) {
        String day = keepDay == null ? null : keepDay.toString();
        jdbc.update("delete from day_priority where task_id = ? and (? is null or day <> ?)", taskId, day, day);
    }
}
