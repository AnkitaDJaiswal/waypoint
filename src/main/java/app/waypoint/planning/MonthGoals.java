package app.waypoint.planning;

import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Component;

/**
 * In plain words: the shelf for each month's Top 3 Goals. It only stores and fetches the goals;
 * the rules (at most three, what a step is) live in {@link MonthGoalService}.
 */
@Component
class MonthGoals {

    static final int LIMIT = 3;

    /** One stored goal: either the user's own words ({@code title}) or a link to a milestone ({@code milestoneId}). */
    record Row(long id, String month, String title, Long milestoneId, int position) {
    }

    private final JdbcTemplate jdbc;

    MonthGoals(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    List<Row> forMonth(YearMonth month) {
        return jdbc.query("select id, month, title, milestone_id, position from month_goal where month = ? order by position, id",
                (rs, i) -> new Row(rs.getLong(1), rs.getString(2), rs.getString(3),
                        rs.getObject(4) == null ? null : rs.getLong(4), rs.getInt(5)),
                month.toString());
    }

    Optional<Row> find(long id) {
        return jdbc.query("select id, month, title, milestone_id, position from month_goal where id = ?",
                (rs, i) -> new Row(rs.getLong(1), rs.getString(2), rs.getString(3),
                        rs.getObject(4) == null ? null : rs.getLong(4), rs.getInt(5)),
                id).stream().findFirst();
    }

    long insert(YearMonth month, String title, Long milestoneId, int position) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(con -> {
            var ps = con.prepareStatement("insert into month_goal (month, title, milestone_id, position) values (?, ?, ?, ?)",
                    new String[] {"id"});
            ps.setString(1, month.toString());
            ps.setString(2, title);
            ps.setObject(3, milestoneId);
            ps.setInt(4, position);
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    void rename(long id, String title) {
        jdbc.update("update month_goal set title = ? where id = ?", title, id);
    }

    void setPosition(long id, int position) {
        jdbc.update("update month_goal set position = ? where id = ?", position, id);
    }

    void delete(long id) {
        jdbc.update("delete from month_goal where id = ?", id);
    }

    /** Monthly goals linked to milestones that no longer exist go too. */
    void deleteLinkedTo(Collection<Long> milestoneIds) {
        for (Long id : milestoneIds) {
            jdbc.update("delete from month_goal where milestone_id = ?", id);
        }
    }
}
