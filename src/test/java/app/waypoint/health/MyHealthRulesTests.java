package app.waypoint.health;

import static org.assertj.core.api.Assertions.assertThat;

import app.waypoint.health.ComingUpItem.Kind;
import app.waypoint.health.ComingUpItem.Repeat;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** In plain words: small checks of the My Health rules that need no database: next dates, sleep hours, pixel levels. */
class MyHealthRulesTests {

    private static ComingUpItem item(String due, Repeat repeat, int n) {
        return new ComingUpItem(1L, "Item", LocalDate.parse(due), repeat, n, Kind.OTHER, null, false);
    }

    @Test
    void nextDatesFollowTheRepeatRule() {
        LocalDate today = LocalDate.parse("2027-02-28");
        assertThat(item("2027-02-28", Repeat.MONTH_END, 1).nextDue(today)).isEqualTo("2027-03-31");
        assertThat(item("2027-03-01", Repeat.MONTH_DAY, 1).nextDue(today)).isEqualTo("2027-04-01"); // done early
        assertThat(item("2027-02-01", Repeat.MONTH_DAY, 1).nextDue(today)).isEqualTo("2027-03-01"); // done late
        assertThat(item("2027-02-20", Repeat.DAYS, 15).nextDue(today)).isEqualTo("2027-03-15");
        assertThat(item("2027-02-20", Repeat.YEARS, 1).nextDue(today)).isEqualTo("2028-02-20");
        assertThat(item("2027-02-20", Repeat.NONE, 1).done(today).finished()).isTrue();
        assertThat(item("2027-02-20", Repeat.MONTH_DAY, 1).repeatText()).isEqualTo("1st of every month");
    }

    @Test
    void sleepHoursCrossMidnight() {
        assertThat(DailyNumbers.sleepHours("23:30", "07:00")).isEqualTo(new BigDecimal("7.5"));
        assertThat(DailyNumbers.sleepHours("00:15", "07:15")).isEqualTo(new BigDecimal("7.0"));
        assertThat(DailyNumbers.sleepHours(null, "07:00")).isNull();
    }

    @Test
    void pixelLevelsGrowWithTheShareOfHabitsDone() {
        assertThat(PixelsReader.level(0, 4)).isZero();
        assertThat(PixelsReader.level(1, 8)).isEqualTo(1);
        assertThat(PixelsReader.level(2, 4)).isEqualTo(2);
        assertThat(PixelsReader.level(4, 4)).isEqualTo(4);
        assertThat(HealthMonthReader.when(-1)).isEqualTo("1 day late");
    }
}
