package app.waypoint.routines;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** In plain words: checks the "which days count?" rule and the rest rules, without a database. */
class ListedRoutineTests {

    private static final YearMonth JAN = YearMonth.of(2027, 1); // 1 Jan 2027 is a Friday; 10 weekend days

    private static ListedRoutine laptop(Set<DayOfWeek> weekly, Set<LocalDate> single) {
        return new ListedRoutine(1, "Office laptop", JAN, JAN.atDay(1), new WeeklyRest(weekly), new SingleDayRest(single));
    }

    @Test
    void everyRestRuleAnswersTheSameQuestion() {
        RestRule weekends = new WeeklyRest(Set.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY));
        RestRule holiday = new SingleDayRest(Set.of(LocalDate.of(2027, 1, 26)));
        assertThat(weekends.restsOn(LocalDate.of(2027, 1, 2))).isTrue();   // Saturday
        assertThat(weekends.restsOn(LocalDate.of(2027, 1, 4))).isFalse();  // Monday
        assertThat(holiday.restsOn(LocalDate.of(2027, 1, 26))).isTrue();
        assertThat(holiday.restsOn(LocalDate.of(2027, 1, 27))).isFalse();
    }

    @Test
    void restDaysFromAllRulesAreLeftOut() {
        ListedRoutine r = laptop(Set.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY), Set.of(LocalDate.of(2027, 1, 26)));
        assertThat(r.countedDays(JAN.atDay(1), JAN.atEndOfMonth(), Set.of())).hasSize(20); // 31 - 10 weekend days - 1 holiday
        assertThat(r.allRestDays()).hasSize(11);
        assertThat(r.isWeeklyRest(LocalDate.of(2027, 1, 2))).isTrue();
        assertThat(r.isWeeklyRest(LocalDate.of(2027, 1, 26))).isFalse();
    }

    @Test
    void aTickedRestDayCountsAsDone() {
        ListedRoutine r = laptop(Set.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY), Set.of());
        Tally t = r.tally(Set.of(LocalDate.of(2027, 1, 1), LocalDate.of(2027, 1, 2)), JAN.atDay(1), JAN.atDay(3));
        assertThat(t).isEqualTo(new Tally(2, 2)); // Fri counts; Sat was a rest day but done anyway; Sun is left out
        assertThat(t.rate()).isEqualTo(100);
    }

    @Test
    void rulesCannotBeChangedAfterTheyAreMade() {
        var days = new java.util.HashSet<>(Set.of(LocalDate.of(2027, 1, 5)));
        SingleDayRest rule = new SingleDayRest(days);
        days.add(LocalDate.of(2027, 1, 6));
        assertThat(rule.restsOn(LocalDate.of(2027, 1, 6))).isFalse();
    }
}
