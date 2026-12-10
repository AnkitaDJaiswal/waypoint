package app.waypoint.insights;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.GoalTrend;
import app.waypoint.planning.Calendar;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The dashboard: a month board of tasks, and weekly, monthly and quarterly trends that answer
 * "am I improving?". Read-only: it reads the planning and routine tables as a reporting view and
 * goal numbers through {@link GoalsApi}.
 */
@Service
@Transactional(readOnly = true)
public class InsightsService {

    private final JdbcTemplate jdbc;
    private final GoalsApi goals;
    private final Clock clock;

    InsightsService(JdbcTemplate jdbc, GoalsApi goals, Clock clock) {
        this.jdbc = jdbc;
        this.goals = goals;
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

    public record AreaRoutineRate(long lifeAreaId, List<Integer> rates) {
    }

    public record Trends(String period, List<PeriodStats> periods, List<GoalTrend> goals, List<AreaRoutineRate> routinesByArea,
            List<GoalsApi.Area> areas) {
    }

    MonthBoard board(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        List<BoardTask> toDo = new ArrayList<>();
        List<BoardTask> planned = new ArrayList<>();
        List<BoardTask> done = new ArrayList<>();
        int[] dropped = {0};
        jdbc.query("""
                select id, title, life_area_id, planned_week, planned_date, done_date, status from task
                where backlog_month = ? order by coalesce(planned_date, '9999'), id""",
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
        LocalDate from = ranges.get(0)[0];
        LocalDate to = ranges.get(ranges.size() - 1)[1];

        // Routine plans and ticks for the whole span, evaluated in memory per period.
        record Plan(long routineId, YearMonth month, LocalDate addedOn, Long areaId) {
        }
        List<Plan> plans = jdbc.query("""
                select rm.routine_id, rm.month, rm.added_on, r.life_area_id from routine_month rm
                join routine r on r.id = rm.routine_id where rm.month between ? and ?""",
                (rs, i) -> new Plan(rs.getLong(1), YearMonth.parse(rs.getString(2)), LocalDate.parse(rs.getString(3)),
                        rs.getObject(4) == null ? null : rs.getLong(4)),
                YearMonth.from(from).toString(), YearMonth.from(to).toString());
        Map<String, Boolean> ticks = new HashMap<>();
        jdbc.query("select routine_id, day from routine_check where day between ? and ?",
                rs -> { ticks.put(rs.getLong(1) + "@" + rs.getString(2), true); }, from.toString(), to.toString());

        List<PeriodStats> stats = new ArrayList<>();
        Map<Long, List<Integer>> areaRates = new HashMap<>();
        List<Long> areaIds = plans.stream().map(Plan::areaId).filter(a -> a != null).distinct().sorted().toList();
        for (int p = 0; p < ranges.size(); p++) {
            LocalDate start = ranges.get(p)[0];
            LocalDate end = ranges.get(p)[1];
            LocalDate countUntil = end.isAfter(today) ? today : end;
            int possible = 0;
            int doneTicks = 0;
            Map<Long, int[]> perArea = new HashMap<>();
            for (Plan plan : plans) {
                LocalDate s = max(max(start, plan.month().atDay(1)), plan.addedOn());
                LocalDate e = min(countUntil, plan.month().atEndOfMonth());
                for (LocalDate d = s; !d.isAfter(e); d = d.plusDays(1)) {
                    possible++;
                    boolean ticked = ticks.containsKey(plan.routineId() + "@" + d);
                    if (ticked) {
                        doneTicks++;
                    }
                    if (plan.areaId() != null) {
                        int[] a = perArea.computeIfAbsent(plan.areaId(), k -> new int[2]);
                        a[1]++;
                        if (ticked) {
                            a[0]++;
                        }
                    }
                }
            }
            for (Long areaId : areaIds) {
                int[] a = perArea.getOrDefault(areaId, new int[2]);
                areaRates.computeIfAbsent(areaId, k -> new ArrayList<>()).add(rate(a[0], a[1]));
            }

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
                    planned, done, prioritiesSet, prioritiesDone, doneTicks, possible, rate(doneTicks, possible)));
        }

        List<LocalDate> ends = ranges.stream().map(r -> r[1].isAfter(today) ? today : r[1]).toList();
        List<GoalTrend> goalTrends = goals.trends(today.getYear(), ends);
        List<AreaRoutineRate> byArea = areaIds.stream().map(id -> new AreaRoutineRate(id, areaRates.get(id))).toList();
        return new Trends(period.name(), stats, goalTrends, byArea, goals.lifeAreas());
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

    private static Integer rate(int done, int possible) {
        return possible == 0 ? null : (int) Math.round(100.0 * done / possible);
    }

    private static LocalDate max(LocalDate a, LocalDate b) {
        return a.isAfter(b) ? a : b;
    }

    private static LocalDate min(LocalDate a, LocalDate b) {
        return a.isBefore(b) ? a : b;
    }
}
