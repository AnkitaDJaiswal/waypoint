package app.waypoint.health;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.Objects;
import java.util.function.Function;

/**
 * In plain words: one day's numbers for the My Health tables and charts, picked up from Today's Health.
 * Sleep hours are worked out here: from the bedtime the night before to the wake-up time.
 */
record DailyNumbers(LocalDate day, Integer water, BigDecimal sleepHours, Integer calories, Integer protein,
                    Integer steps) {

    static DailyNumbers of(LocalDate day, HealthLog log) {
        return new DailyNumbers(day, log.water(), sleepHours(log.sleep(), log.wake()), log.calories(), log.protein(),
                log.steps());
    }

    /** Hours from bedtime to wake-up, crossing midnight when needed ("23:30" to "07:00" = 7.5). Null if one is missing. */
    static BigDecimal sleepHours(String sleep, String wake) {
        if (sleep == null || wake == null) {
            return null;
        }
        Duration d = Duration.between(LocalTime.parse(sleep), LocalTime.parse(wake));
        if (d.isNegative() || d.isZero()) {
            d = d.plusHours(24);
        }
        return BigDecimal.valueOf(d.toMinutes()).divide(BigDecimal.valueOf(60), 1, RoundingMode.HALF_UP);
    }

    /** The averages of a list of days: each number over the days that have it (empty days are not zeros). */
    record Averages(Integer water, BigDecimal sleepHours, Integer calories, Integer protein, Integer steps) {

        static Averages of(Collection<DailyNumbers> days) {
            return new Averages(avgInt(days, d -> d.water() == null || d.water() == 0 ? null : d.water()),
                    avgDecimal(days), avgInt(days, DailyNumbers::calories), avgInt(days, DailyNumbers::protein),
                    avgInt(days, DailyNumbers::steps));
        }

        private static Integer avgInt(Collection<DailyNumbers> days, Function<DailyNumbers, Integer> f) {
            var values = days.stream().map(f).filter(Objects::nonNull).toList();
            return values.isEmpty() ? null : (int) Math.round(values.stream().mapToInt(Integer::intValue).average().orElse(0));
        }

        private static BigDecimal avgDecimal(Collection<DailyNumbers> days) {
            var values = days.stream().map(DailyNumbers::sleepHours).filter(Objects::nonNull).toList();
            if (values.isEmpty()) {
                return null;
            }
            return values.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                    .divide(BigDecimal.valueOf(values.size()), 1, RoundingMode.HALF_UP);
        }
    }
}
