package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: one line of the Daily Routines page, ready to show. A record: plain data that can't change.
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
 * @param streakPick   true when the owner chose this routine for "My Streaks"
 */
record RoutineRow(long id, String name, LocalDate addedOn, List<LocalDate> checks, List<LocalDate> restDays,
        List<DayOfWeek> restWeekdays, int done, int possible, Integer rate, int eligible, Integer monthRate,
        Integer previousRate, int streak, boolean streakPick) {
}
