package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * In plain words: one routine on one month's list, together with its rest days. It answers the small
 * questions every count needs: "is this a rest day?" and "which days count?".
 *
 * <p>A day counts when it is inside the month, on or after the day the routine joined the list, and not a
 * rest day. Rest days come from two places: weekly ones ("every Saturday and Sunday") and single ones
 * ("25 December"). Keeping this rule in one small class means the page, the streaks and the Dashboard can
 * never disagree about what counts.
 *
 * @param restWeekdays weekdays that are always rest days in this month
 * @param restDays single rest days in this month (on top of the weekly ones)
 */
record ListedRoutine(long routineId, String name, YearMonth month, LocalDate addedOn,
        Set<DayOfWeek> restWeekdays, Set<LocalDate> restDays) {

    /** True when the routine doesn't apply on this day, so the day is left out of every count. */
    boolean isRest(LocalDate day) {
        return restWeekdays.contains(day.getDayOfWeek()) || restDays.contains(day);
    }

    /** The days between {@code from} and {@code to} (both included) that count, clipped to this month. */
    List<LocalDate> countedDays(LocalDate from, LocalDate to) {
        LocalDate start = latest(from, month.atDay(1), addedOn);
        LocalDate end = to.isBefore(month.atEndOfMonth()) ? to : month.atEndOfMonth();
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            if (!isRest(d)) {
                days.add(d);
            }
        }
        return days;
    }

    /** Ticks and counted days between {@code from} and {@code to}. Ticks on rest days are ignored. */
    Tally tally(Set<LocalDate> ticks, LocalDate from, LocalDate to) {
        List<LocalDate> counted = countedDays(from, to);
        int done = (int) counted.stream().filter(ticks::contains).count();
        return new Tally(done, counted.size());
    }

    /** Every rest day of this month, weekly and single together, in date order. */
    List<LocalDate> allRestDays() {
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            if (isRest(d)) {
                days.add(d);
            }
        }
        return days;
    }

    private static LocalDate latest(LocalDate a, LocalDate b, LocalDate c) {
        LocalDate ab = a.isAfter(b) ? a : b;
        return ab.isAfter(c) ? ab : c;
    }
}
