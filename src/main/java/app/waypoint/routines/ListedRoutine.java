package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * In plain words: one routine on one month's list, together with its rest rules. It answers the small
 * questions every count needs: "is this a rest day?" and "which days count?".
 *
 * <p>A day counts when it is inside the month and no {@link RestRule} rests on it (or it was ticked
 * anyway). Keeping this rule in one small class means the page, the streaks and the
 * Dashboard can never disagree about what counts.
 *
 * @param weekly     weekly rest days in this month ("every Saturday and Sunday")
 * @param singleDays single rest days in this month ("25 December")
 */
record ListedRoutine(long routineId, String name, YearMonth month,
        WeeklyRest weekly, SingleDayRest singleDays) {

    /** Every rest rule of this routine in this month. A new kind of rule only has to be added here. */
    List<RestRule> restRules() {
        return List.of(weekly, singleDays);
    }

    /** True when any rest rule rests on this day. */
    boolean isRest(LocalDate day) {
        return restRules().stream().anyMatch(rule -> rule.restsOn(day));
    }

    /** True when this day is a rest day because of the weekly rule (changed in the ⬛ menu, not by right-click). */
    boolean isWeeklyRest(LocalDate day) {
        return weekly.restsOn(day);
    }

    List<DayOfWeek> restWeekdays() {
        return weekly.inOrder();
    }

    /** THE rule for one day: it counts unless it is a rest day; a rest day ticked anyway (done on a day off) counts. */
    boolean counts(LocalDate day, Set<LocalDate> ticks) {
        return !isRest(day) || ticks.contains(day);
    }

    /**
     * The days between {@code from} and {@code to} (both included) that count, clipped to this month.
     * Every day from the 1st counts, even before the routine was added: ticks are often filled in later.
     * A rest day is left out, unless it was ticked anyway (done on a day off): then it counts as a done day.
     */
    List<LocalDate> countedDays(LocalDate from, LocalDate to, Set<LocalDate> ticks) {
        LocalDate start = latest(from, month.atDay(1));
        LocalDate end = to.isBefore(month.atEndOfMonth()) ? to : month.atEndOfMonth();
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            if (counts(d, ticks)) {
                days.add(d);
            }
        }
        return days;
    }

    /** Ticks and counted days between {@code from} and {@code to}. A ticked rest day counts as done. */
    Tally tally(Set<LocalDate> ticks, LocalDate from, LocalDate to) {
        List<LocalDate> counted = countedDays(from, to, ticks);
        int done = (int) counted.stream().filter(ticks::contains).count();
        return new Tally(done, counted.size());
    }

    /** Every rest day of this month, from all rules together, in date order. */
    List<LocalDate> allRestDays() {
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            if (isRest(d)) {
                days.add(d);
            }
        }
        return days;
    }

    private static LocalDate latest(LocalDate a, LocalDate b) {
        return a.isAfter(b) ? a : b;
    }
}
