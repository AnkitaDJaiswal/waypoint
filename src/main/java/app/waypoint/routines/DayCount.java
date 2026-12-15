package app.waypoint.routines;

import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: one day's routine score, worked out on the server so every screen shows the same numbers
 * (the Today ring, the summary card, the Month Planner dots). The screens never count on their own.
 *
 * @param day        the day
 * @param done       routines ticked that day, among the ones that count
 * @param counted    routines that count that day: not resting, or resting but done anyway
 * @param restingIds routines resting that day and not ticked (Today folds them into "resting today")
 */
record DayCount(LocalDate day, int done, int counted, List<Long> restingIds) {
}
