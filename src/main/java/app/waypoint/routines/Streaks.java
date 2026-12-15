package app.waypoint.routines;

import java.time.LocalDate;
import java.util.Set;
import java.util.function.Predicate;

/**
 * In plain words: counts a streak, the number of days in a row a routine was ticked.
 *
 * <p>Walk back one day at a time from today: a ticked day adds one, a rest day is simply stepped over (it
 * neither adds nor breaks the streak), and the first missed day stops the count. Today doesn't break a
 * streak while it is still unticked, because the day isn't over yet.
 */
final class Streaks {

    private Streaks() {
    }

    static int count(Set<LocalDate> ticks, Predicate<LocalDate> isRest, LocalDate today) {
        LocalDate oldestTick = ticks.stream().min(LocalDate::compareTo).orElse(null);
        if (oldestTick == null) {
            return 0;
        }
        int streak = 0;
        LocalDate day = ticks.contains(today) ? today : today.minusDays(1);
        while (!day.isBefore(oldestTick)) {
            if (ticks.contains(day)) {
                streak++;
            } else if (!isRest.test(day)) {
                break;
            }
            day = day.minusDays(1);
        }
        return streak;
    }
}
