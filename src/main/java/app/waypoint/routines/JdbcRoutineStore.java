package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * In plain words: the routines' filing cabinet. Every SQL statement for routines lives here, behind the
 * {@link RoutineStore} promise, so the rule classes never see a table.
 *
 * <p>Tables (see V4 and V14): {@code routine} (the name), {@code routine_month} (which routines are on a
 * month's list, their order and weekly rest days), {@code routine_check} (one row per ticked day),
 * {@code routine_rest_day} (single rest days) and {@code routine_month_plan} (months already set up).
 *
 * <p>Speed: lists, ticks and rest days are each read with one query and grouped in memory with hash maps,
 * instead of one query per routine (the "N+1 queries" problem).
 */
@Repository
class JdbcRoutineStore implements RoutineStore {

    private static final String LISTED = """
            select r.id, r.name, rm.month, rm.rest_weekdays from routine_month rm
            join routine r on r.id = rm.routine_id where %s order by rm.month, rm.position, r.id""";

    private final JdbcTemplate jdbc;
    /** The same connection, but with named values (":ids") instead of "?", so a list of ids is passed safely. */
    private final NamedParameterJdbcTemplate named;

    JdbcRoutineStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
    }

    // --- reading ---

    @Override
    public List<ListedRoutine> listed(YearMonth from, YearMonth to) {
        Map<Long, Set<LocalDate>> singles = groupByRoutine(
                "select routine_id, day from routine_rest_day where day between :from and :to",
                Map.of("from", from.atDay(1).toString(), "to", to.atEndOfMonth().toString()));
        return queryListed("rm.month between :from and :to", singles, Map.of("from", from.toString(), "to", to.toString()));
    }

    @Override
    public Map<Long, List<ListedRoutine>> history(Collection<Long> routineIds, YearMonth until) {
        if (routineIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, Set<LocalDate>> singles = groupByRoutine(
                "select routine_id, day from routine_rest_day where routine_id in (:ids)", Map.of("ids", routineIds));
        return queryListed("rm.routine_id in (:ids) and rm.month <= :until", singles,
                Map.of("ids", routineIds, "until", until.toString())).stream()
                .collect(Collectors.groupingBy(ListedRoutine::routineId));
    }

    @Override
    public Map<Long, Set<LocalDate>> ticks(LocalDate from, LocalDate to) {
        return groupByRoutine("select routine_id, day from routine_check where day between :from and :to",
                Map.of("from", from.toString(), "to", to.toString()));
    }

    @Override
    public Map<Long, Set<LocalDate>> ticksUpTo(Collection<Long> routineIds, LocalDate until) {
        if (routineIds.isEmpty()) {
            return Map.of();
        }
        return groupByRoutine("select routine_id, day from routine_check where routine_id in (:ids) and day <= :until",
                Map.of("ids", routineIds, "until", until.toString()));
    }

    @Override
    public boolean exists(long routineId) {
        return count("select count(*) from routine where id = ?", routineId) > 0;
    }

    @Override
    public Optional<ListedRoutine> find(long routineId, YearMonth month) {
        return listed(month, month).stream().filter(r -> r.routineId() == routineId).findFirst();
    }

    @Override
    public List<Long> order(YearMonth month) {
        return jdbc.queryForList("select routine_id from routine_month where month = ? order by position, routine_id",
                Long.class, month.toString());
    }

    // --- setting a month up ---

    @Override
    public Optional<String> plannedFrom(YearMonth month) {
        return jdbc.queryForList("select coalesce(carried_from, '') from routine_month_plan where month = ?",
                String.class, month.toString()).stream().findFirst();
    }

    @Override
    public Optional<YearMonth> latestPlannedBefore(YearMonth month) {
        return jdbc.queryForList("select month from routine_month_plan where month < ? order by month desc limit 1",
                String.class, month.toString()).stream().findFirst().map(YearMonth::parse);
    }

    @Override
    public void copyList(YearMonth from, YearMonth to) {
        jdbc.update("""
                insert into routine_month (routine_id, month, position, rest_weekdays)
                select routine_id, ?, position, rest_weekdays from routine_month where month = ?""",
                to.toString(), from.toString());
    }

    @Override
    public void markPlanned(YearMonth month, YearMonth carriedFrom) {
        jdbc.update("insert into routine_month_plan (month, carried_from) values (?, ?)",
                month.toString(), carriedFrom == null ? null : carriedFrom.toString());
    }

    // --- changing ---

    @Override
    public long add(YearMonth month, String name) {
        jdbc.update("insert into routine (name) values (?)", name);
        long id = jdbc.queryForObject("select last_insert_rowid()", Long.class);
        int next = count("select coalesce(max(position), 0) + 1 from routine_month where month = ?", month.toString());
        jdbc.update("insert into routine_month (routine_id, month, position) values (?, ?, ?)",
                id, month.toString(), next);
        return id;
    }

    @Override
    public void rename(long routineId, String name) {
        jdbc.update("update routine set name = ? where id = ?", name, routineId);
    }

    @Override
    public void removeFromMonth(long routineId, YearMonth month) {
        jdbc.update("delete from routine_month where routine_id = ? and month = ?", routineId, month.toString());
        int uses = count("""
                select (select count(*) from routine_month where routine_id = ?)
                     + (select count(*) from routine_check where routine_id = ?)""", routineId, routineId);
        if (uses == 0) {
            jdbc.update("delete from routine where id = ?", routineId);
        }
    }

    @Override
    public void saveOrder(YearMonth month, List<Long> routineIds) {
        for (int i = 0; i < routineIds.size(); i++) {
            jdbc.update("update routine_month set position = ? where routine_id = ? and month = ?",
                    i + 1, routineIds.get(i), month.toString());
        }
    }

    @Override
    public void tick(long routineId, LocalDate day, boolean done) {
        String sql = done ? "insert or ignore into routine_check (routine_id, day) values (?, ?)"
                : "delete from routine_check where routine_id = ? and day = ?";
        jdbc.update(sql, routineId, day.toString());
    }

    @Override
    public void saveRestWeekdays(long routineId, YearMonth month, Collection<DayOfWeek> weekdays) {
        String text = weekdays.stream().sorted().map(DayOfWeek::name).collect(Collectors.joining(","));
        jdbc.update("update routine_month set rest_weekdays = ? where routine_id = ? and month = ?",
                text, routineId, month.toString());
    }

    @Override
    public void restDay(long routineId, LocalDate day, boolean rest) {
        String sql = rest ? "insert or ignore into routine_rest_day (routine_id, day) values (?, ?)"
                : "delete from routine_rest_day where routine_id = ? and day = ?";
        jdbc.update(sql, routineId, day.toString());
    }

    // --- helpers ---

    /** Runs the shared list query with a filter, and gives each row its own month's single rest days. */
    private List<ListedRoutine> queryListed(String where, Map<Long, Set<LocalDate>> singles, Map<String, ?> values) {
        return named.query(LISTED.formatted(where), values, (rs, i) -> {
            long id = rs.getLong(1);
            YearMonth month = YearMonth.parse(rs.getString(3));
            Set<LocalDate> inMonth = singles.getOrDefault(id, Set.of()).stream()
                    .filter(d -> YearMonth.from(d).equals(month)).collect(Collectors.toSet());
            return new ListedRoutine(id, rs.getString(2), month,
                    new WeeklyRest(weekdays(rs.getString(4))), new SingleDayRest(inMonth));
        });
    }

    /** Runs a "routine_id, day" query and groups the days per routine in a hash map of hash sets. */
    private Map<Long, Set<LocalDate>> groupByRoutine(String sql, Map<String, ?> values) {
        Map<Long, Set<LocalDate>> days = new HashMap<>();
        named.query(sql, values, rs -> {
            days.computeIfAbsent(rs.getLong(1), k -> new HashSet<>()).add(LocalDate.parse(rs.getString(2)));
        });
        return days;
    }

    /** 'SATURDAY,SUNDAY' to a set of weekdays; an empty text means none. */
    private static Set<DayOfWeek> weekdays(String text) {
        if (text == null || text.isBlank()) {
            return Collections.emptySet();
        }
        Set<DayOfWeek> days = EnumSet.noneOf(DayOfWeek.class);
        Arrays.stream(text.split(",")).map(String::strip).map(DayOfWeek::valueOf).forEach(days::add);
        return days;
    }

    private int count(String sql, Object... args) {
        Integer n = jdbc.queryForObject(sql, Integer.class, args);
        return n == null ? 0 : n;
    }

    // --- "My Streaks" ---

    @Override
    public Set<Long> streakPicks() {
        return new HashSet<>(jdbc.queryForList("select id from routine where streak_pick = 1", Long.class));
    }

    @Override
    public void saveStreakPicks(Collection<Long> routineIds) {
        jdbc.update("update routine set streak_pick = 0 where streak_pick = 1");
        if (!routineIds.isEmpty()) {
            named.update("update routine set streak_pick = 1 where id in (:ids)", Map.of("ids", routineIds));
        }
    }

    // --- health habits ---

    @Override
    public Map<Long, HabitSetting> habitSettings() {
        Map<Long, HabitSetting> out = new HashMap<>();
        jdbc.query("select id, on_health, per_period, times from routine where on_health = 1 or per_period <> 'DAY'",
                rs -> {
                    out.put(rs.getLong(1), new HabitSetting(rs.getInt(2) == 1,
                            HabitPeriod.valueOf(rs.getString(3)), rs.getInt(4)));
                });
        return out;
    }

    @Override
    public void saveHabit(long routineId, HabitSetting s) {
        jdbc.update("update routine set on_health = ?, per_period = ?, times = ? where id = ?",
                s.onHealth() ? 1 : 0, s.per().name(), s.times(), routineId);
    }
}
