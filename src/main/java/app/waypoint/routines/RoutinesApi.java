package app.waypoint.routines;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the one door other modules may use to ask Routines for something.
 *
 * <p>The Dashboard needs "how many routine ticks out of how many days" for a week, a month or a quarter.
 * Instead of reading the routine tables itself (and maybe forgetting the rest-day rule), it asks here, and
 * gets the same answer the Daily Routines page shows.
 */
@Component
public class RoutinesApi {

    private final RoutineStore routines;
    private final HabitReader habits;
    private final RoutineMonthSetup setup;
    private final Clock clock;

    RoutinesApi(RoutineStore routines, HabitReader habits, RoutineMonthSetup setup, Clock clock) {
        this.routines = routines;
        this.habits = habits;
        this.setup = setup;
        this.clock = clock;
    }

    /**
     * Ticks out of days that count between two dates (both included). Days after today are not counted;
     * rest days are not counted unless they were ticked anyway.
     */
    @Transactional(readOnly = true)
    public Tally progress(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(clock);
        LocalDate until = to.isAfter(today) ? today : to;
        if (until.isBefore(from)) {
            return Tally.NONE;
        }
        Map<Long, Set<LocalDate>> ticks = routines.ticks(from, until);
        return routines.listed(YearMonth.from(from), YearMonth.from(until)).stream()
                .map(r -> r.tally(ticks.getOrDefault(r.routineId(), Set.of()), from, until))
                .reduce(Tally.NONE, Tally::plus);
    }

    // --- health habits (the My Health page) ---

    /**
     * One health habit's month. {@code days} holds one state per day from {@code from} (the Monday on or before
     * the 1st) to the Sunday on or after the last day: DONE, MISSED, REST or FUTURE.
     */
    public record Habit(long routineId, String name, HabitPeriod per, int times, LocalDate from, List<String> days,
            List<HabitWeek> weeks, int monthDone, int monthTarget, int soFarTarget, int streak, String streakUnit) {
    }

    /** One Monday-to-Sunday week of a habit: ticks, the week's target (0 = none) and whether it was met. */
    public record HabitWeek(LocalDate monday, int done, int target, boolean met) {
    }

    /** A routine on the month's list with its health-habit settings, for the "Choose Habits" window. */
    public record HabitChoice(long routineId, String name, boolean onHealth, HabitPeriod per, int times) {
    }

    /** The month's health habits with their counts and streaks (sets the month's list up, like the Routines page). */
    @Transactional
    public List<Habit> habits(YearMonth month) {
        return habits.habits(month);
    }

    /** Every routine on the month's list, in order, with its health-habit settings. */
    @Transactional
    public List<HabitChoice> habitChoices(YearMonth month) {
        setup.ensure(month);
        Map<Long, HabitSetting> settings = routines.habitSettings();
        return routines.listed(month, month).stream().map(r -> {
            HabitSetting s = settings.getOrDefault(r.routineId(), HabitSetting.NONE);
            return new HabitChoice(r.routineId(), r.name(), s.onHealth(), s.per(), s.times());
        }).toList();
    }

    /** Shows or hides a routine on My Health and sets how often it should be done. A daily habit is always once. */
    @Transactional
    public void saveHabit(long routineId, boolean onHealth, HabitPeriod per, int times) {
        if (!routines.exists(routineId)) {
            throw new app.waypoint.system.NotFoundException("Routine", routineId);
        }
        HabitPeriod period = per == null ? HabitPeriod.DAY : per;
        int max = period == HabitPeriod.WEEK ? 7 : 31;
        if (period != HabitPeriod.DAY && (times < 1 || times > max)) {
            throw new IllegalArgumentException("Times must be between 1 and " + max);
        }
        routines.saveHabit(routineId, new HabitSetting(onHealth, period, period == HabitPeriod.DAY ? 1 : times));
    }

    /**
     * Saves a new order for some routines of a month (the health habits) without moving the others: the places
     * these routines had on the full list are filled again, in the new order. So Today and Daily Routines show the
     * same order as My Health.
     */
    @Transactional
    public void reorder(YearMonth month, List<Long> routineIds) {
        List<Long> full = routines.order(month);
        if (new HashSet<>(routineIds).size() != routineIds.size() || !full.containsAll(routineIds)) {
            throw new IllegalArgumentException("The new order must list routines of this month once each");
        }
        Set<Long> moving = new HashSet<>(routineIds);
        List<Long> result = new ArrayList<>(full);
        int next = 0;
        for (int i = 0; i < result.size(); i++) {
            if (moving.contains(result.get(i))) {
                result.set(i, routineIds.get(next++));
            }
        }
        routines.saveOrder(month, result);
    }

    /** How many days a routine was ticked between two dates (both included). */
    @Transactional(readOnly = true)
    public int ticksBetween(long routineId, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            return 0;
        }
        return HabitReader.countBetween(routines.ticksUpTo(List.of(routineId), to).getOrDefault(routineId, Set.of()),
                from, to);
    }

    /** The routines that are health habits now (id to name), in no special order. */
    @Transactional(readOnly = true)
    public Map<Long, String> healthHabitNames(YearMonth month) {
        Map<Long, HabitSetting> settings = routines.habitSettings();
        Map<Long, String> out = new LinkedHashMap<>();
        routines.listed(month, month).stream().filter(r -> settings.getOrDefault(r.routineId(), HabitSetting.NONE).onHealth())
                .forEach(r -> out.put(r.routineId(), r.name()));
        return out;
    }

    /** For each day between two dates: which of these routines were ticked that day (days with none are left out). */
    @Transactional(readOnly = true)
    public Map<LocalDate, Set<Long>> ticksByDay(Set<Long> routineIds, LocalDate from, LocalDate to) {
        Map<LocalDate, Set<Long>> out = new TreeMap<>();
        routines.ticks(from, to).forEach((id, days) -> {
            if (routineIds.contains(id)) {
                days.forEach(d -> out.computeIfAbsent(d, k -> new HashSet<>()).add(id));
            }
        });
        return out;
    }
}
