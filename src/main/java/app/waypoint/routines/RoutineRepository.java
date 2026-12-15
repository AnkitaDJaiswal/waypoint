package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * In plain words: the routines' filing cabinet. Every SQL statement for routines lives here, so the
 * service above can talk in plain ideas ("the list for December", "tick this day") instead of tables.
 *
 * <p>Tables (see V4 and V14): {@code routine} (the name), {@code routine_month} (which routines are on a
 * month's list, their order and weekly rest days), {@code routine_check} (one row per ticked day),
 * {@code routine_rest_day} (single rest days) and {@code routine_month_plan} (months already set up).
 */
@Repository
class RoutineRepository {

    private final JdbcTemplate jdbc;

    RoutineRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // --- reading ---

    /** The lists of every month from {@code from} to {@code to}, each in its own order, with rest days. */
    List<ListedRoutine> listed(YearMonth from, YearMonth to) {
        Map<Long, Set<LocalDate>> singles = restDays(from.atDay(1), to.atEndOfMonth());
        return jdbc.query("""
                select r.id, r.name, rm.month, rm.added_on, rm.rest_weekdays from routine_month rm
                join routine r on r.id = rm.routine_id where rm.month between ? and ?
                order by rm.month, rm.position, r.id""",
                (rs, i) -> {
                    long id = rs.getLong(1);
                    YearMonth month = YearMonth.parse(rs.getString(3));
                    Set<LocalDate> inMonth = singles.getOrDefault(id, Set.of()).stream()
                            .filter(d -> YearMonth.from(d).equals(month)).collect(Collectors.toSet());
                    return new ListedRoutine(id, rs.getString(2), month, LocalDate.parse(rs.getString(4)),
                            weekdays(rs.getString(5)), inMonth);
                },
                from.toString(), to.toString());
    }

    /** Every month one routine was listed in, so a streak can step over rest days in earlier months. */
    List<ListedRoutine> history(long routineId) {
        Map<Long, Set<LocalDate>> singles = Map.of(routineId, Set.copyOf(jdbc.query(
                "select day from routine_rest_day where routine_id = ?",
                (rs, i) -> LocalDate.parse(rs.getString(1)), routineId)));
        return jdbc.query("""
                select r.name, rm.month, rm.added_on, rm.rest_weekdays from routine_month rm
                join routine r on r.id = rm.routine_id where rm.routine_id = ?""",
                (rs, i) -> {
                    YearMonth month = YearMonth.parse(rs.getString(2));
                    Set<LocalDate> inMonth = singles.get(routineId).stream()
                            .filter(d -> YearMonth.from(d).equals(month)).collect(Collectors.toSet());
                    return new ListedRoutine(routineId, rs.getString(1), month, LocalDate.parse(rs.getString(3)),
                            weekdays(rs.getString(4)), inMonth);
                },
                routineId);
    }

    /** Ticked days per routine between two dates (both included). */
    Map<Long, Set<LocalDate>> ticks(LocalDate from, LocalDate to) {
        Map<Long, Set<LocalDate>> ticks = new HashMap<>();
        jdbc.query("select routine_id, day from routine_check where day between ? and ?",
                rs -> {
                    ticks.computeIfAbsent(rs.getLong(1), k -> new HashSet<>()).add(LocalDate.parse(rs.getString(2)));
                },
                from.toString(), to.toString());
        return ticks;
    }

    /** Every ticked day of one routine up to and including {@code until}. */
    Set<LocalDate> ticksOf(long routineId, LocalDate until) {
        return Set.copyOf(jdbc.query("select day from routine_check where routine_id = ? and day <= ?",
                (rs, i) -> LocalDate.parse(rs.getString(1)), routineId, until.toString()));
    }

    boolean exists(long routineId) {
        return count("select count(*) from routine where id = ?", routineId) > 0;
    }

    /** The routine's entry on a month's list, if it is on that list. */
    Optional<ListedRoutine> find(long routineId, YearMonth month) {
        return listed(month, month).stream().filter(r -> r.routineId() == routineId).findFirst();
    }

    List<Long> order(YearMonth month) {
        return jdbc.queryForList("select routine_id from routine_month where month = ? order by position, routine_id",
                Long.class, month.toString());
    }

    // --- setting a month up ---

    /**
     * Whether a month is set up already. Empty when it isn't; otherwise the month it was carried over from
     * (an empty string when it started fresh).
     */
    Optional<String> plannedFrom(YearMonth month) {
        return jdbc.queryForList("select coalesce(carried_from, '') from routine_month_plan where month = ?",
                String.class, month.toString()).stream().findFirst();
    }

    /** The latest month before {@code month} that has been set up, if any. */
    Optional<YearMonth> latestPlannedBefore(YearMonth month) {
        return jdbc.queryForList("select month from routine_month_plan where month < ? order by month desc limit 1",
                String.class, month.toString()).stream().findFirst().map(YearMonth::parse);
    }

    /** Copies a month's list, order and weekly rest days into another month, counting from its 1st. */
    void copyList(YearMonth from, YearMonth to) {
        jdbc.update("""
                insert into routine_month (routine_id, month, position, added_on, rest_weekdays)
                select routine_id, ?, position, ?, rest_weekdays from routine_month where month = ?""",
                to.toString(), to.atDay(1).toString(), from.toString());
    }

    void markPlanned(YearMonth month, YearMonth carriedFrom) {
        jdbc.update("insert into routine_month_plan (month, carried_from) values (?, ?)",
                month.toString(), carriedFrom == null ? null : carriedFrom.toString());
    }

    // --- changing ---

    /** Creates a routine at the end of a month's list. Returns its id. */
    long add(YearMonth month, String name, LocalDate addedOn) {
        jdbc.update("insert into routine (name) values (?)", name);
        long id = jdbc.queryForObject("select last_insert_rowid()", Long.class);
        int next = count("select coalesce(max(position), 0) + 1 from routine_month where month = ?", month.toString());
        jdbc.update("insert into routine_month (routine_id, month, position, added_on) values (?, ?, ?, ?)",
                id, month.toString(), next, addedOn.toString());
        return id;
    }

    void rename(long routineId, String name) {
        jdbc.update("update routine set name = ? where id = ?", name, routineId);
    }

    /** Takes a routine off a month's list; deletes it completely once no month and no tick uses it. */
    void removeFromMonth(long routineId, YearMonth month) {
        jdbc.update("delete from routine_month where routine_id = ? and month = ?", routineId, month.toString());
        int uses = count("""
                select (select count(*) from routine_month where routine_id = ?)
                     + (select count(*) from routine_check where routine_id = ?)""", routineId, routineId);
        if (uses == 0) {
            jdbc.update("delete from routine where id = ?", routineId);
        }
    }

    /** Saves a month's order: the first id becomes position 1, and so on. */
    void saveOrder(YearMonth month, List<Long> routineIds) {
        for (int i = 0; i < routineIds.size(); i++) {
            jdbc.update("update routine_month set position = ? where routine_id = ? and month = ?",
                    i + 1, routineIds.get(i), month.toString());
        }
    }

    void tick(long routineId, LocalDate day, boolean done) {
        if (done) {
            jdbc.update("insert or ignore into routine_check (routine_id, day) values (?, ?)", routineId, day.toString());
        } else {
            jdbc.update("delete from routine_check where routine_id = ? and day = ?", routineId, day.toString());
        }
    }

    void saveRestWeekdays(long routineId, YearMonth month, Collection<DayOfWeek> weekdays) {
        String text = weekdays.stream().sorted().map(DayOfWeek::name).collect(Collectors.joining(","));
        jdbc.update("update routine_month set rest_weekdays = ? where routine_id = ? and month = ?",
                text, routineId, month.toString());
    }

    void restDay(long routineId, LocalDate day, boolean rest) {
        if (rest) {
            jdbc.update("insert or ignore into routine_rest_day (routine_id, day) values (?, ?)", routineId, day.toString());
        } else {
            jdbc.update("delete from routine_rest_day where routine_id = ? and day = ?", routineId, day.toString());
        }
    }

    // --- helpers ---

    private Map<Long, Set<LocalDate>> restDays(LocalDate from, LocalDate to) {
        Map<Long, Set<LocalDate>> days = new HashMap<>();
        jdbc.query("select routine_id, day from routine_rest_day where day between ? and ?",
                rs -> {
                    days.computeIfAbsent(rs.getLong(1), k -> new HashSet<>()).add(LocalDate.parse(rs.getString(2)));
                },
                from.toString(), to.toString());
        return days;
    }

    /** 'SATURDAY,SUNDAY' to a set of weekdays; an empty text means none. */
    private static Set<DayOfWeek> weekdays(String text) {
        Set<DayOfWeek> days = EnumSet.noneOf(DayOfWeek.class);
        if (text != null && !text.isBlank()) {
            Arrays.stream(text.split(",")).map(String::strip).map(DayOfWeek::valueOf).forEach(days::add);
        }
        return days;
    }

    private int count(String sql, Object... args) {
        Integer n = jdbc.queryForObject(sql, Integer.class, args);
        return n == null ? 0 : n;
    }
}
