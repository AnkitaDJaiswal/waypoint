package app.waypoint.routines;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: builds the Daily Routines page for a month. It only reads and counts; every change goes
 * through {@link RoutineCommands}. Keeping "read" and "change" apart is the <b>Single Responsibility
 * principle</b> (each class has one reason to change).
 *
 * <p>Each row gets two scores: "so far" (days up to today) and "whole month" (every day that counts this
 * month), for example 10/13 so far and 10/28 for the month. Rest days never count.
 *
 * <p>Speed: the whole page is built from a handful of queries, whatever the number of routines. Streaks for
 * all routines come from one load of their history and ticks, then a walk back over the days in memory.
 */
@Component
class RoutineMonthReader {

    private final RoutineStore store;
    private final RoutineMonthSetup setup;
    private final Clock clock;

    RoutineMonthReader(RoutineStore store, RoutineMonthSetup setup, Clock clock) {
        this.store = store;
        this.setup = setup;
        this.clock = clock;
    }

    @Transactional
    MonthView month(YearMonth month) {
        String carriedFrom = setup.ensure(month);
        LocalDate today = LocalDate.now(clock);
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        LocalDate soFar = today.isBefore(last) ? today : last;

        List<ListedRoutine> listed = store.listed(month, month);
        Map<Long, Set<LocalDate>> ticks = store.ticks(first, last);
        Map<Long, Tally> lastMonth = finalScores(month.minusMonths(1), today);
        Map<Long, Integer> streaks = streaks(listed.stream().map(ListedRoutine::routineId).toList(), today);
        Set<Long> streakPicks = store.streakPicks();

        List<RoutineRow> rows = new ArrayList<>();
        Tally soFarTotal = Tally.NONE;
        Tally monthTotal = Tally.NONE;
        for (ListedRoutine r : listed) {
            Set<LocalDate> ticked = ticks.getOrDefault(r.routineId(), Set.of());
            Tally upToToday = r.tally(ticked, first, soFar);
            Tally wholeMonth = new Tally(upToToday.done(), r.countedDays(first, last, ticked).size());
            Tally previous = lastMonth.get(r.routineId());
            rows.add(new RoutineRow(r.routineId(), r.name(), ticked.stream().sorted().toList(),
                    r.allRestDays(), r.restWeekdays(), upToToday.done(), upToToday.possible(), upToToday.rate(),
                    wholeMonth.possible(), wholeMonth.rate(), previous == null ? null : previous.rate(),
                    streaks.getOrDefault(r.routineId(), 0), streakPicks.contains(r.routineId())));
            soFarTotal = soFarTotal.plus(upToToday);
            monthTotal = monthTotal.plus(wholeMonth);
        }
        Integer previousRate = lastMonth.values().stream().reduce(Tally.NONE, Tally::plus).rate();
        return new MonthView(month.toString(), today, daysOf(month), rows, soFarTotal.done(), soFarTotal.possible(),
                soFarTotal.rate(), monthTotal.possible(), monthTotal.rate(), previousRate, carriedFrom,
                dayCounts(listed, ticks, first, last));
    }

    /**
     * Each day's score: how many routines count that day and how many of those were ticked. A routine
     * resting that day doesn't count (and is listed as resting), unless it was ticked anyway.
     */
    private static List<DayCount> dayCounts(List<ListedRoutine> listed, Map<Long, Set<LocalDate>> ticks,
            LocalDate first, LocalDate last) {
        List<DayCount> days = new ArrayList<>();
        for (LocalDate day = first; !day.isAfter(last); day = day.plusDays(1)) {
            int done = 0;
            int counted = 0;
            List<Long> resting = new ArrayList<>();
            for (ListedRoutine r : listed) {
                Set<LocalDate> ticked = ticks.getOrDefault(r.routineId(), Set.of());
                if (r.counts(day, ticked)) {
                    counted++;
                    done += ticked.contains(day) ? 1 : 0;
                } else {
                    resting.add(r.routineId());
                }
            }
            days.add(new DayCount(day, done, counted, resting));
        }
        return days;
    }

    /** Each routine's score in a month (up to today). Doesn't set that month up, so looking never changes it. */
    private Map<Long, Tally> finalScores(YearMonth month, LocalDate today) {
        Map<Long, Set<LocalDate>> ticks = store.ticks(month.atDay(1), month.atEndOfMonth());
        return store.listed(month, month).stream().collect(Collectors.toMap(ListedRoutine::routineId,
                r -> r.tally(ticks.getOrDefault(r.routineId(), Set.of()), month.atDay(1), today)));
    }

    /** Current streaks of many routines from two queries in total, stepping over rest days in every month. */
    private Map<Long, Integer> streaks(List<Long> routineIds, LocalDate today) {
        Map<Long, List<ListedRoutine>> history = store.history(routineIds, YearMonth.from(today));
        Map<Long, Set<LocalDate>> ticks = store.ticksUpTo(routineIds, today);
        return routineIds.stream().collect(Collectors.toMap(id -> id, id -> Streaks.count(
                ticks.getOrDefault(id, Set.of()), restLookup(history.getOrDefault(id, List.of())), today)));
    }

    /** "Is this day a rest day?" across months: find the day's month (a hash map lookup), then ask its rules. */
    private static Predicate<LocalDate> restLookup(List<ListedRoutine> months) {
        Map<YearMonth, ListedRoutine> byMonth = months.stream()
                .collect(Collectors.toMap(ListedRoutine::month, r -> r, (a, b) -> a));
        return day -> {
            ListedRoutine listed = byMonth.get(YearMonth.from(day));
            return listed != null && listed.isRest(day);
        };
    }

    private static List<LocalDate> daysOf(YearMonth month) {
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            days.add(d);
        }
        return days;
    }
}
