package app.waypoint.routines;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** In plain words: checks how a streak is counted, without a database. */
class StreaksTests {

    private static final LocalDate WED = LocalDate.of(2027, 2, 10);

    private static boolean weekend(LocalDate d) {
        return d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
    }

    @Test
    void todayUntickedDoesNotBreakTheStreak() {
        assertThat(Streaks.count(Set.of(WED.minusDays(1), WED.minusDays(2)), d -> false, WED)).isEqualTo(2);
        assertThat(Streaks.count(Set.of(WED, WED.minusDays(1)), d -> false, WED)).isEqualTo(2);
    }

    @Test
    void restDaysAreSteppedOver() {
        // Fri 5 and Mon 8, Tue 9 ticked; the weekend in between is a rest day
        Set<LocalDate> ticks = Set.of(LocalDate.of(2027, 2, 5), LocalDate.of(2027, 2, 8), LocalDate.of(2027, 2, 9));
        assertThat(Streaks.count(ticks, StreaksTests::weekend, WED)).isEqualTo(3);
        assertThat(Streaks.count(ticks, d -> false, WED)).isEqualTo(2); // without rest days the weekend breaks it
    }

    @Test
    void noTicksNoStreak() {
        assertThat(Streaks.count(Set.of(), d -> true, WED)).isZero();
    }
}
