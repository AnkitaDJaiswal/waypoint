package app.waypoint.routines;

import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Routines are chosen per month and ticked per day.
 *
 * <p>The first time a month is opened, last month's list is carried over automatically. From then on
 * the month's list is its own: edits, removals and reordering don't touch other months, and an
 * emptied list stays empty. Ticks are kept forever, so history and trends survive changes.
 */
@Service
@Transactional
class RoutineService {

    private final JdbcTemplate jdbc;
    private final Clock clock;

    RoutineService(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** {@code streak}: days in a row ticked, up to today (or up to yesterday while today isn't ticked yet). */
    record RoutineRow(long id, String name, Long lifeAreaId, LocalDate addedOn, List<LocalDate> checks, int done,
            int possible, Integer rate, int streak) {
    }

    record MonthView(String month, LocalDate today, List<LocalDate> days, List<RoutineRow> routines, int done,
            int possible, Integer rate, String carriedFrom) {
    }

    MonthView month(String monthText) {
        YearMonth month = parse(monthText);
        String carriedFrom = ensurePlanned(month);
        LocalDate today = LocalDate.now(clock);
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            days.add(d);
        }
        Map<Long, List<LocalDate>> checks = jdbc.query(
                "select routine_id, day from routine_check where day between ? and ? order by day",
                (rs, i) -> Map.entry(rs.getLong(1), LocalDate.parse(rs.getString(2))),
                month.atDay(1).toString(), month.atEndOfMonth().toString()).stream()
                .collect(Collectors.groupingBy(Map.Entry::getKey,
                        Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
        List<RoutineRow> rows = jdbc.query("""
                select r.id, r.name, r.life_area_id, rm.added_on from routine_month rm
                join routine r on r.id = rm.routine_id where rm.month = ? order by rm.position, r.id""",
                (rs, i) -> {
                    long id = rs.getLong(1);
                    Long area = rs.getObject(3) == null ? null : rs.getLong(3);
                    LocalDate addedOn = LocalDate.parse(rs.getString(4));
                    List<LocalDate> ticks = checks.getOrDefault(id, List.of());
                    int possible = possibleDays(month, addedOn, today);
                    int done = (int) ticks.stream().filter(d -> !d.isBefore(addedOn) && !d.isAfter(today)).count();
                    return new RoutineRow(id, rs.getString(2), area, addedOn, ticks, done, possible, rate(done, possible),
                            streak(id, today));
                },
                month.toString());
        int done = rows.stream().mapToInt(RoutineRow::done).sum();
        int possible = rows.stream().mapToInt(RoutineRow::possible).sum();
        return new MonthView(month.toString(), today, days, rows, done, possible, rate(done, possible), carriedFrom);
    }

    MonthView add(String monthText, String name, Long lifeAreaId) {
        YearMonth month = parse(monthText);
        ensurePlanned(month);
        String clean = requireName(name);
        jdbc.update("insert into routine (name, life_area_id) values (?, ?)", clean, lifeAreaId);
        long id = jdbc.queryForObject("select last_insert_rowid()", Long.class);
        int next = jdbc.queryForObject("select coalesce(max(position), 0) + 1 from routine_month where month = ?",
                Integer.class, month.toString());
        LocalDate today = LocalDate.now(clock);
        LocalDate addedOn = YearMonth.from(today).equals(month) ? today : month.atDay(1);
        jdbc.update("insert into routine_month (routine_id, month, position, added_on) values (?, ?, ?, ?)",
                id, month.toString(), next, addedOn.toString());
        return month(month.toString());
    }

    /** Renames a routine or changes its area. The name is shared by every month it appears in. */
    void update(long routineId, String name, Long lifeAreaId) {
        requireRoutine(routineId);
        jdbc.update("update routine set name = ?, life_area_id = ? where id = ?", requireName(name), lifeAreaId, routineId);
    }

    /** Takes a routine off one month's list. Its ticks stay, so past months keep their history. */
    MonthView remove(long routineId, String monthText) {
        YearMonth month = parse(monthText);
        jdbc.update("delete from routine_month where routine_id = ? and month = ?", routineId, month.toString());
        Integer uses = jdbc.queryForObject("""
                select (select count(*) from routine_month where routine_id = ?)
                     + (select count(*) from routine_check where routine_id = ?)""", Integer.class, routineId, routineId);
        if (uses != null && uses == 0) {
            jdbc.update("delete from routine where id = ?", routineId);
        }
        renumber(month);
        return month(month.toString());
    }

    MonthView move(long routineId, String monthText, int direction) {
        YearMonth month = parse(monthText);
        List<Long> order = new ArrayList<>(jdbc.queryForList(
                "select routine_id from routine_month where month = ? order by position, routine_id", Long.class, month.toString()));
        int from = order.indexOf(routineId);
        if (from < 0) {
            throw new NotFoundException("Routine", routineId);
        }
        int to = from + Integer.signum(direction);
        if (to >= 0 && to < order.size()) {
            order.add(to, order.remove(from));
            for (int i = 0; i < order.size(); i++) {
                jdbc.update("update routine_month set position = ? where routine_id = ? and month = ?", i + 1, order.get(i), month.toString());
            }
        }
        return month(month.toString());
    }

    void check(long routineId, LocalDate day, boolean done) {
        requireRoutine(routineId);
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("You can't tick a day that hasn't happened yet");
        }
        Integer inMonth = jdbc.queryForObject("select count(*) from routine_month where routine_id = ? and month = ?",
                Integer.class, routineId, YearMonth.from(day).toString());
        if (inMonth == null || inMonth == 0) {
            throw new IllegalArgumentException("This routine is not on that month's list");
        }
        if (done) {
            jdbc.update("insert or ignore into routine_check (routine_id, day) values (?, ?)", routineId, day.toString());
        } else {
            jdbc.update("delete from routine_check where routine_id = ? and day = ?", routineId, day.toString());
        }
    }

    // --- helpers ---

    /** Sets up a month the first time it is used, carrying over the latest earlier month's list. */
    private String ensurePlanned(YearMonth month) {
        List<String> existing = jdbc.queryForList("select coalesce(carried_from, '') from routine_month_plan where month = ?",
                String.class, month.toString());
        if (!existing.isEmpty()) {
            return existing.get(0).isEmpty() ? null : existing.get(0);
        }
        List<String> earlier = jdbc.queryForList(
                "select month from routine_month_plan where month < ? order by month desc limit 1", String.class, month.toString());
        String from = earlier.isEmpty() ? null : earlier.get(0);
        if (from != null) {
            jdbc.update("""
                    insert into routine_month (routine_id, month, position, added_on)
                    select routine_id, ?, position, ? from routine_month where month = ?""",
                    month.toString(), month.atDay(1).toString(), from);
        }
        jdbc.update("insert into routine_month_plan (month, carried_from) values (?, ?)", month.toString(), from);
        return from;
    }

    private void renumber(YearMonth month) {
        List<Long> order = jdbc.queryForList(
                "select routine_id from routine_month where month = ? order by position, routine_id", Long.class, month.toString());
        for (int i = 0; i < order.size(); i++) {
            jdbc.update("update routine_month set position = ? where routine_id = ? and month = ?", i + 1, order.get(i), month.toString());
        }
    }

    /** Days that count for a routine: from when it was added until today, within the month. */
    /** Days in a row the routine was ticked, ending today, or yesterday when today isn't ticked yet. */
    private int streak(long routineId, LocalDate today) {
        List<LocalDate> days = jdbc.query("select day from routine_check where routine_id = ? and day <= ? order by day desc",
                (rs, i) -> LocalDate.parse(rs.getString(1)), routineId, today.toString());
        return countStreak(days, today);
    }

    /** Counts consecutive days in {@code daysNewestFirst} ending at today or yesterday. */
    static int countStreak(List<LocalDate> daysNewestFirst, LocalDate today) {
        if (daysNewestFirst.isEmpty()) {
            return 0;
        }
        LocalDate expected = daysNewestFirst.getFirst().equals(today) ? today : today.minusDays(1);
        int count = 0;
        for (LocalDate d : daysNewestFirst) {
            if (!d.equals(expected)) {
                break;
            }
            count++;
            expected = expected.minusDays(1);
        }
        return count;
    }

    static int possibleDays(YearMonth month, LocalDate addedOn, LocalDate today) {
        LocalDate start = addedOn.isAfter(month.atDay(1)) ? addedOn : month.atDay(1);
        LocalDate end = today.isBefore(month.atEndOfMonth()) ? today : month.atEndOfMonth();
        return end.isBefore(start) ? 0 : (int) ChronoUnit.DAYS.between(start, end) + 1;
    }

    static Integer rate(int done, int possible) {
        return possible == 0 ? null : (int) Math.round(100.0 * done / possible);
    }

    private void requireRoutine(long id) {
        Integer n = jdbc.queryForObject("select count(*) from routine where id = ?", Integer.class, id);
        if (n == null || n == 0) {
            throw new NotFoundException("Routine", id);
        }
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        return name.strip();
    }

    private static YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }

}
