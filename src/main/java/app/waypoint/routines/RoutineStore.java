package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * In plain words: what the routines rules need from storage, written as a list of plain questions and
 * orders ("the list for December", "tick this day"), with no SQL in sight.
 *
 * <p>Why an interface: the rule classes ({@link RoutineMonthReader}, {@link RoutineCommands}) depend on
 * this promise, not on the database code behind it. That is the <b>Dependency Inversion principle</b>:
 * high-level rules don't depend on low-level details; both depend on an abstraction. Today the only
 * implementation is {@link JdbcRoutineStore} (SQLite); a test or a future database could bring another one
 * without touching the rules.
 */
interface RoutineStore {

    // --- reading ---

    /** The lists of every month from {@code from} to {@code to}, each in its own order, with rest rules. */
    List<ListedRoutine> listed(YearMonth from, YearMonth to);

    /** Every month each of these routines was listed in, up to {@code until}, grouped by routine. One query for all. */
    Map<Long, List<ListedRoutine>> history(Collection<Long> routineIds, YearMonth until);

    /** Ticked days per routine between two dates (both included). */
    Map<Long, Set<LocalDate>> ticks(LocalDate from, LocalDate to);

    /** Every ticked day of these routines up to {@code until}, grouped by routine. One query for all. */
    Map<Long, Set<LocalDate>> ticksUpTo(Collection<Long> routineIds, LocalDate until);

    boolean exists(long routineId);

    /** The routine's entry on a month's list, if it is on that list. */
    Optional<ListedRoutine> find(long routineId, YearMonth month);

    /** The ids on a month's list, in order. */
    List<Long> order(YearMonth month);

    /** The routines chosen for "My Streaks" (empty: none chosen, so the longest streaks show). */
    Set<Long> streakPicks();

    // --- setting a month up ---

    /** Empty when the month isn't set up; otherwise the month it was carried over from ("" when it started fresh). */
    Optional<String> plannedFrom(YearMonth month);

    Optional<YearMonth> latestPlannedBefore(YearMonth month);

    /** Copies a month's list, order and weekly rest days into another month. */
    void copyList(YearMonth from, YearMonth to);

    void markPlanned(YearMonth month, YearMonth carriedFrom);

    // --- changing ---

    /** Creates a routine at the end of a month's list. Returns its id. */
    long add(YearMonth month, String name);

    void rename(long routineId, String name);

    /** Takes a routine off a month's list; deletes it completely once no month and no tick uses it. */
    void removeFromMonth(long routineId, YearMonth month);

    /** Saves a month's order: the first id becomes position 1, and so on. */
    void saveOrder(YearMonth month, List<Long> routineIds);

    void tick(long routineId, LocalDate day, boolean done);

    void saveRestWeekdays(long routineId, YearMonth month, Collection<DayOfWeek> weekdays);

    void restDay(long routineId, LocalDate day, boolean rest);

    /** Replaces the "My Streaks" choice with these routines (an empty list clears it). */
    void saveStreakPicks(Collection<Long> routineIds);

    // --- health habits (My Health page) ---

    /** Every routine's health-habit settings, by routine id (routines never set up are left out). */
    Map<Long, HabitSetting> habitSettings();

    void saveHabit(long routineId, HabitSetting setting);
}
