package app.waypoint.routines;

import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: the whole Daily Routines page for one month, ready to send to the screen. Totals are the
 * rows added together.
 *
 * @param previousRate last month's final %, for "Vs November"
 * @param carriedFrom  the month this list was copied from, or null
 * @param dayCounts    each day's score (done of counted, and who is resting), in date order
 */
record MonthView(String month, LocalDate today, List<LocalDate> days, List<RoutineRow> routines, int done,
        int possible, Integer rate, int eligible, Integer monthRate, Integer previousRate, String carriedFrom,
        List<DayCount> dayCounts) {
}
