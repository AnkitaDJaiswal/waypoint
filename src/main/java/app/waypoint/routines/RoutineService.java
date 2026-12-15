package app.waypoint.routines;

import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the rules of the Daily Routines page. Routines are chosen per month and ticked per day.
 *
 * <p>The first time a month is opened, last month's list (with its weekly rest days) is carried over
 * automatically. From then on the month's list is its own: edits, removals and reordering don't touch other
 * months, and an emptied list stays empty. Ticks are kept forever, so history and trends survive changes.
 *
 * <p>Counting: a <b>rest day</b> is a day a routine doesn't apply. It can't be ticked and never counts.
 * Each row reports two scores: "so far" (days up to today) and "whole month" (every day that counts this
 * month), for example 10/13 so far and 10/28 for the month.
 */
@Service
@Transactional
class RoutineService {

    private final RoutineRepository routines;
    private final Clock clock;

    RoutineService(RoutineRepository routines, Clock clock) {
        this.routines = routines;
        this.clock = clock;
    }

    /**
     * One routine on the month's page.
     *
     * @param checks       ticked days this month
     * @param restDays     rest days this month (weekly and single), shown as dark boxes
     * @param restWeekdays weekly rest days, for example [SATURDAY, SUNDAY]
     * @param done         ticks on days that count, up to today
     * @param possible     days that count up to today
     * @param rate         done out of possible, as a % ("so far")
     * @param eligible     days that count in the whole month
     * @param monthRate    done out of eligible, as a % (the row's "10/28 · 36%")
     * @param previousRate last month's final %, or null when it wasn't on last month's list
     * @param streak       days in a row ticked up to today (or yesterday while today isn't ticked); rest days are stepped over
     */
    record RoutineRow(long id, String name, LocalDate addedOn, List<LocalDate> checks, List<LocalDate> restDays,
            List<DayOfWeek> restWeekdays, int done, int possible, Integer rate, int eligible, Integer monthRate,
            Integer previousRate, int streak) {
    }

    /**
     * The whole month's page. Totals are the rows added together.
     *
     * @param previousRate last month's final %, for "Vs November"
     */
    record MonthView(String month, LocalDate today, List<LocalDate> days, List<RoutineRow> routines, int done,
            int possible, Integer rate, int eligible, Integer monthRate, Integer previousRate, String carriedFrom) {
    }

    MonthView month(String monthText) {
        YearMonth month = parse(monthText);
        String carriedFrom = ensurePlanned(month);
        LocalDate today = LocalDate.now(clock);
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        LocalDate soFar = today.isBefore(last) ? today : last;

        Map<Long, Set<LocalDate>> ticks = routines.ticks(first, last);
        YearMonth before = month.minusMonths(1);
        Map<Long, Set<LocalDate>> ticksBefore = routines.ticks(before.atDay(1), before.atEndOfMonth());
        Map<Long, Tally> previous = routines.listed(before, before).stream().collect(Collectors.toMap(
                ListedRoutine::routineId,
                r -> r.tally(ticksBefore.getOrDefault(r.routineId(), Set.of()), before.atDay(1), today)));

        List<RoutineRow> rows = new ArrayList<>();
        Tally soFarTotal = Tally.NONE;
        Tally monthTotal = Tally.NONE;
        for (ListedRoutine r : routines.listed(month, month)) {
            Set<LocalDate> ticked = ticks.getOrDefault(r.routineId(), Set.of());
            Tally upToToday = r.tally(ticked, first, soFar);
            int eligible = r.countedDays(first, last).size();
            Tally wholeMonth = new Tally(upToToday.done(), eligible);
            Tally lastMonth = previous.get(r.routineId());
            rows.add(new RoutineRow(r.routineId(), r.name(), r.addedOn(), ticked.stream().sorted().toList(),
                    r.allRestDays(), r.restWeekdays().stream().sorted().toList(), upToToday.done(), upToToday.possible(),
                    upToToday.rate(), eligible, wholeMonth.rate(), lastMonth == null ? null : lastMonth.rate(),
                    streak(r.routineId(), today)));
            soFarTotal = soFarTotal.plus(upToToday);
            monthTotal = monthTotal.plus(wholeMonth);
        }
        Integer previousRate = previous.values().stream().reduce(Tally.NONE, Tally::plus).rate();
        return new MonthView(month.toString(), today, daysOf(month), rows, soFarTotal.done(), soFarTotal.possible(),
                soFarTotal.rate(), monthTotal.possible(), monthTotal.rate(), previousRate, carriedFrom);
    }

    MonthView add(String monthText, String name) {
        YearMonth month = parse(monthText);
        ensurePlanned(month);
        LocalDate today = LocalDate.now(clock);
        // Added this month: counts from today. Added to a later (or earlier) month: counts from its 1st.
        LocalDate addedOn = YearMonth.from(today).equals(month) ? today : month.atDay(1);
        routines.add(month, requireName(name), addedOn);
        return month(month.toString());
    }

    /** Renames a routine. The name is shared by every month it appears in. */
    void rename(long routineId, String name) {
        requireRoutine(routineId);
        routines.rename(routineId, requireName(name));
    }

    /** Takes a routine off one month's list. Its ticks stay, so past months keep their history. */
    MonthView remove(long routineId, String monthText) {
        YearMonth month = parse(monthText);
        routines.removeFromMonth(routineId, month);
        routines.saveOrder(month, routines.order(month)); // close the gap: 1, 2, 3 …
        return month(month.toString());
    }

    /** Saves the order after a drag. The ids must be exactly the routines on that month's list. */
    MonthView reorder(String monthText, List<Long> routineIds) {
        YearMonth month = parse(monthText);
        if (routineIds == null || !new HashSet<>(routineIds).equals(new HashSet<>(routines.order(month)))
                || routineIds.size() != routines.order(month).size()) {
            throw new IllegalArgumentException("The new order must list every routine of the month once");
        }
        routines.saveOrder(month, routineIds);
        return month(month.toString());
    }

    void check(long routineId, LocalDate day, boolean done) {
        ListedRoutine listed = requireListed(routineId, day);
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("You can't tick a day that hasn't happened yet");
        }
        if (done && listed.isRest(day)) {
            throw new IllegalArgumentException("That day is a rest day for this routine, so it can't be ticked");
        }
        routines.tick(routineId, day, done);
    }

    /** Sets the weekly rest days of a routine in one month, for example Saturday and Sunday. */
    MonthView setRestWeekdays(String monthText, long routineId, Set<DayOfWeek> weekdays) {
        YearMonth month = parse(monthText);
        requireListed(routineId, month.atDay(1));
        routines.saveRestWeekdays(routineId, month, weekdays == null ? Set.of() : weekdays);
        return month(month.toString());
    }

    /**
     * Makes one day a rest day, or a normal day again (right-click on the page). A day that is already a
     * weekly rest day is changed in the Rest Days menu instead, so the two kinds never fight each other.
     */
    MonthView setRestDay(long routineId, LocalDate day, boolean rest) {
        ListedRoutine listed = requireListed(routineId, day);
        if (listed.restWeekdays().contains(day.getDayOfWeek())) {
            String weekday = day.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH);
            throw new IllegalArgumentException("Every " + weekday + " is already a rest day for this routine. "
                    + "Change it in its Rest Days menu.");
        }
        routines.restDay(routineId, day, rest);
        return month(YearMonth.from(day).toString());
    }

    // --- helpers ---

    /** Sets up a month the first time it is used, carrying over the latest earlier month's list. */
    private String ensurePlanned(YearMonth month) {
        var planned = routines.plannedFrom(month);
        if (planned.isPresent()) {
            return planned.get().isEmpty() ? null : planned.get();
        }
        YearMonth from = routines.latestPlannedBefore(month).orElse(null);
        if (from != null) {
            routines.copyList(from, month);
        }
        routines.markPlanned(month, from);
        return from == null ? null : from.toString();
    }

    /** The streak, stepping over rest days in this and earlier months. */
    private int streak(long routineId, LocalDate today) {
        Map<YearMonth, ListedRoutine> byMonth = routines.history(routineId).stream()
                .collect(Collectors.toMap(ListedRoutine::month, Function.identity()));
        return Streaks.count(routines.ticksOf(routineId, today), day -> {
            ListedRoutine listed = byMonth.get(YearMonth.from(day));
            return listed != null && listed.isRest(day);
        }, today);
    }

    private ListedRoutine requireListed(long routineId, LocalDate day) {
        requireRoutine(routineId);
        return routines.find(routineId, YearMonth.from(day))
                .orElseThrow(() -> new IllegalArgumentException("This routine is not on that month's list"));
    }

    private void requireRoutine(long id) {
        if (!routines.exists(id)) {
            throw new NotFoundException("Routine", id);
        }
    }

    private static List<LocalDate> daysOf(YearMonth month) {
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            days.add(d);
        }
        return days;
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        return name.strip();
    }

    static YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }
}
