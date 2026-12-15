package app.waypoint.routines;

import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.HashSet;
import java.util.List;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: every change on the Daily Routines page, with its rules: add, rename, remove, reorder,
 * tick, and rest days. Each change checks its rules first, saves through {@link RoutineStore}, and then
 * returns the fresh page from {@link RoutineMonthReader} where the screen needs it.
 *
 * <p>Rules worth knowing: a future day can't be ticked; a rest day CAN be ticked (done on a day off, it then
 * counts as a done day); a day that is a weekly rest
 * day is changed in the Rest Days menu, not one by one; a new order must list every routine of the month once.
 */
@Service
@Transactional
class RoutineCommands {

    private final RoutineStore store;
    private final RoutineMonthSetup setup;
    private final RoutineMonthReader reader;
    private final Clock clock;

    RoutineCommands(RoutineStore store, RoutineMonthSetup setup, RoutineMonthReader reader, Clock clock) {
        this.store = store;
        this.setup = setup;
        this.reader = reader;
        this.clock = clock;
    }

    MonthView add(YearMonth month, String name) {
        setup.ensure(month);
        LocalDate today = LocalDate.now(clock);
        // Added this month: counts from today. Added to another month: counts from its 1st.
        LocalDate addedOn = YearMonth.from(today).equals(month) ? today : month.atDay(1);
        store.add(month, requireName(name), addedOn);
        return reader.month(month);
    }

    /** Renames a routine. The name is shared by every month it appears in. */
    void rename(long routineId, String name) {
        requireRoutine(routineId);
        store.rename(routineId, requireName(name));
    }

    /** Takes a routine off one month's list. Its ticks stay, so past months keep their history. */
    MonthView remove(YearMonth month, long routineId) {
        store.removeFromMonth(routineId, month);
        store.saveOrder(month, store.order(month)); // close the gap: 1, 2, 3 …
        return reader.month(month);
    }

    /** Saves the order after a drag. */
    MonthView reorder(YearMonth month, List<Long> routineIds) {
        List<Long> current = store.order(month);
        if (routineIds == null || routineIds.size() != current.size() || !new HashSet<>(routineIds).equals(new HashSet<>(current))) {
            throw new IllegalArgumentException("The new order must list every routine of the month once");
        }
        store.saveOrder(month, routineIds);
        return reader.month(month);
    }

    /** The most routines "My Streaks" can show: the card has room for three lines. */
    static final int MAX_STREAK_PICKS = 3;

    /**
     * Chooses the routines shown in "My Streaks" (up to three, from this month's list). An empty list goes back
     * to the automatic choice: the three longest streaks.
     */
    MonthView chooseStreaks(YearMonth month, List<Long> routineIds) {
        Set<Long> picks = new LinkedHashSet<>(routineIds == null ? List.of() : routineIds);
        if (picks.size() > MAX_STREAK_PICKS) {
            throw new IllegalArgumentException("Choose up to " + MAX_STREAK_PICKS + " routines for My Streaks");
        }
        if (!new HashSet<>(store.order(month)).containsAll(picks)) {
            throw new IllegalArgumentException("Only routines on this month's list can be chosen");
        }
        store.saveStreakPicks(picks);
        return reader.month(month);
    }

    void check(long routineId, LocalDate day, boolean done) {
        requireListed(routineId, day);
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("You can't tick a day that hasn't happened yet");
        }
        store.tick(routineId, day, done);
    }

    /** Sets the weekly rest days of a routine in one month, for example Saturday and Sunday. */
    MonthView setRestWeekdays(YearMonth month, long routineId, Set<DayOfWeek> weekdays) {
        requireListed(routineId, month.atDay(1));
        store.saveRestWeekdays(routineId, month, weekdays == null ? Set.of() : weekdays);
        return reader.month(month);
    }

    /** Makes one day a rest day, or a normal day again (right-click on the page). */
    MonthView setRestDay(long routineId, LocalDate day, boolean rest) {
        ListedRoutine listed = requireListed(routineId, day);
        if (listed.isWeeklyRest(day)) {
            String weekday = day.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH);
            throw new IllegalArgumentException("Every " + weekday + " is already a rest day for this routine. "
                    + "Change it in its Rest Days menu.");
        }
        store.restDay(routineId, day, rest);
        return reader.month(YearMonth.from(day));
    }

    // --- checks ---

    private ListedRoutine requireListed(long routineId, LocalDate day) {
        requireRoutine(routineId);
        return store.find(routineId, YearMonth.from(day))
                .orElseThrow(() -> new IllegalArgumentException("This routine is not on that month's list"));
    }

    private void requireRoutine(long id) {
        if (!store.exists(id)) {
            throw new NotFoundException("Routine", id);
        }
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        return name.strip();
    }
}
