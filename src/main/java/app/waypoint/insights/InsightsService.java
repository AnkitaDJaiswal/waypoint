package app.waypoint.insights;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.GoalTrend;
import app.waypoint.planning.Calendar;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.routines.Tally;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The dashboard: a month board of tasks, and weekly, monthly and quarterly trends that answer
 * "am I improving?". Read-only: it reads the planning tables as a reporting view, routine numbers
 * through {@link RoutinesApi} and goal numbers through {@link GoalsApi}.
 */
@Service
@Transactional(readOnly = true)
public class InsightsService {

    private final JdbcTemplate jdbc;
    private final GoalsApi goals;
    private final RoutinesApi routines;
    private final Clock clock;

    InsightsService(JdbcTemplate jdbc, GoalsApi goals, RoutinesApi routines, Clock clock) {
        this.jdbc = jdbc;
        this.goals = goals;
        this.routines = routines;
        this.clock = clock;
    }

    public enum Period { WEEK, MONTH, QUARTER }

    record BoardTask(long id, String title, Long lifeAreaId, String plannedWeek, String plannedDate, String doneDate) {
    }

    record MonthBoard(String month, List<BoardTask> toDo, List<BoardTask> planned, List<BoardTask> done, int dropped) {
    }

    public record PeriodStats(String label, LocalDate start, LocalDate end, boolean current, int tasksPlanned, int tasksDone,
            int prioritiesSet, int prioritiesDone, int routineDone, int routinePossible, Integer routineRate) {
    }

    public record Trends(String period, List<PeriodStats> periods, List<GoalTrend> goals, List<GoalsApi.Area> areas) {
    }

    MonthBoard board(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        List<BoardTask> toDo = new ArrayList<>();
        List<BoardTask> planned = new ArrayList<>();
        List<BoardTask> done = new ArrayList<>();
        int[] dropped = {0};
        jdbc.query("""
                select id, title, life_area_id, planned_week, planned_date, done_date, status from task
                where plan_month = ? order by coalesce(planned_date, '9999'), id""",
                rs -> {
                    BoardTask t = new BoardTask(rs.getLong(1), rs.getString(2), rs.getObject(3) == null ? null : rs.getLong(3),
                            rs.getString(4), rs.getString(5), rs.getString(6));
                    switch (rs.getString(7)) {
                        case "DONE" -> done.add(t);
                        case "DROPPED" -> dropped[0]++;
                        default -> (t.plannedWeek() == null ? toDo : planned).add(t);
                    }
                },
                month.toString());
        return new MonthBoard(month.toString(), toDo, planned, done, dropped[0]);
    }

    public Trends trends(Period period, int count) {
        LocalDate today = LocalDate.now(clock);
        List<LocalDate[]> ranges = ranges(period, today, Math.max(1, Math.min(count, 52)));
        List<PeriodStats> stats = new ArrayList<>();
        for (int p = 0; p < ranges.size(); p++) {
            LocalDate start = ranges.get(p)[0];
            LocalDate end = ranges.get(p)[1];
            // Routines module does the counting, so rest days are left out exactly as on the Daily Routines page
            Tally routine = routines.progress(start, end);

            int planned = count("""
                    select count(*) from task where status <> 'DROPPED' and (
                      planned_date between ? and ?
                      or (planned_date is null and planned_week is not null and planned_week in (%s)))""",
                    start, end, weeksStartingIn(start, end));
            int done = jdbc.queryForObject("select count(*) from task where status = 'DONE' and done_date between ? and ?",
                    Integer.class, start.toString(), end.toString());
            String weeks = weeksStartingIn(start, end);
            int prioritiesSet = count("select count(*) from week_priority wp where wp.week in (%s)", null, null, weeks);
            int prioritiesDone = count("""
                    select count(*) from week_priority wp join task t on t.id = wp.task_id
                    where t.status = 'DONE' and wp.week in (%s)""", null, null, weeks);
            stats.add(new PeriodStats(label(period, start), start, end, !today.isBefore(start) && !today.isAfter(end),
                    planned, done, prioritiesSet, prioritiesDone, routine.done(), routine.possible(), routine.rate()));
        }

        List<LocalDate> ends = ranges.stream().map(r -> r[1].isAfter(today) ? today : r[1]).toList();
        List<GoalTrend> goalTrends = goals.trends(today.getYear(), ends);
        return new Trends(period.name(), stats, goalTrends, goals.lifeAreas());
    }

    // --- helpers ---

    /** The last {@code count} periods, oldest first, ending with the one containing today. */
    static List<LocalDate[]> ranges(Period period, LocalDate today, int count) {
        List<LocalDate[]> out = new ArrayList<>();
        LocalDate start = switch (period) {
            case WEEK -> today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case MONTH -> today.withDayOfMonth(1);
            case QUARTER -> today.with(IsoFields.DAY_OF_QUARTER, 1);
        };
        for (int i = 0; i < count; i++) {
            LocalDate end = switch (period) {
                case WEEK -> start.plusDays(6);
                case MONTH -> start.plusMonths(1).minusDays(1);
                case QUARTER -> start.plusMonths(3).minusDays(1);
            };
            out.add(new LocalDate[] {start, end});
            start = switch (period) {
                case WEEK -> start.minusWeeks(1);
                case MONTH -> start.minusMonths(1);
                case QUARTER -> start.minusMonths(3);
            };
        }
        Collections.reverse(out);
        return out;
    }

    private static String label(Period period, LocalDate start) {
        return switch (period) {
            case WEEK -> "W" + start.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
            case MONTH -> start.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.ENGLISH)
                    + (start.getMonthValue() == 1 ? " " + start.getYear() : "");
            case QUARTER -> "Q" + start.get(IsoFields.QUARTER_OF_YEAR) + " " + start.getYear();
        };
    }

    /** SQL list of the ISO weeks whose Monday falls in the range, quoted for an IN clause. */
    private static String weeksStartingIn(LocalDate start, LocalDate end) {
        List<String> weeks = new ArrayList<>();
        for (LocalDate d = start.with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY)); !d.isAfter(end); d = d.plusWeeks(1)) {
            weeks.add("'" + Calendar.weekOf(d) + "'");
        }
        return weeks.isEmpty() ? "''" : String.join(",", weeks);
    }

    private int count(String sqlWithWeeks, LocalDate start, LocalDate end, String weeks) {
        String sql = sqlWithWeeks.formatted(weeks);
        return start == null
                ? jdbc.queryForObject(sql, Integer.class)
                : jdbc.queryForObject(sql, Integer.class, start.toString(), end.toString());
    }
}
