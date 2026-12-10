package app.waypoint.planning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;

class CalendarTests {

    @Test
    void weekSpanningTwoYearsBelongsToTheMonthOfItsThursday() {
        // Mon 28 Dec 2026 to Sun 3 Jan 2027: Thursday is 31 Dec, so it is week 53 of 2026 and belongs to December.
        assertThat(Calendar.weekOf(LocalDate.of(2027, 1, 2))).isEqualTo("2026-W53");
        assertThat(Calendar.monthOfWeek("2026-W53")).isEqualTo(YearMonth.of(2026, 12));
        assertThat(Calendar.weeksOfMonth(YearMonth.of(2027, 1))).first().isEqualTo("2027-W01");
        assertThat(Calendar.weeksOfMonth(YearMonth.of(2026, 12))).last().isEqualTo("2026-W53");
    }

    @Test
    void everyWeekBelongsToExactlyOneMonth() {
        int total = 0;
        for (int m = 1; m <= 12; m++) {
            total += Calendar.weeksOfMonth(YearMonth.of(2027, m)).size();
        }
        assertThat(total).isEqualTo(52);
    }

    @Test
    void mondayOfWeek() {
        assertThat(Calendar.mondayOf("2027-W03")).isEqualTo(LocalDate.of(2027, 1, 18));
        assertThatThrownBy(() -> Calendar.mondayOf("2027-W60")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Calendar.mondayOf("next week")).isInstanceOf(IllegalArgumentException.class);
    }
}
