package app.waypoint.health;

import java.math.BigDecimal;

/**
 * In plain words: one day's health numbers, as the owner typed them. Any value except water can be empty (null)
 * until she fills it in.
 *
 * @param water    glasses drunk so far (0 or more)
 * @param wake     wake-up time, "HH:mm"
 * @param sleep    the time she went to sleep the night before, "HH:mm"
 * @param calories total calories eaten (kcal)
 * @param protein  protein eaten (grams)
 * @param steps    total steps walked
 * @param weight   weight in kg, usually only on the weigh-in day
 */
record HealthLog(int water, String wake, String sleep, Integer calories, Integer protein, Integer steps, BigDecimal weight) {

    static final HealthLog EMPTY = new HealthLog(0, null, null, null, null, null, null);

    /** Checks each value is sensible, so a typo (such as 18000 g of protein) is caught with a clear message. */
    HealthLog {
        Check.range("Water", water, 0, 30);
        wake = Check.time("Wake-up time", wake);
        sleep = Check.time("Sleep time", sleep);
        Check.range("Total calories", calories, 0, 20_000);
        Check.range("Protein intake", protein, 0, 1_000);
        Check.range("Total steps count", steps, 0, 200_000);
        if (weight != null && (weight.compareTo(BigDecimal.valueOf(20)) < 0 || weight.compareTo(BigDecimal.valueOf(400)) > 0)) {
            throw new IllegalArgumentException("Weight must be between 20 and 400 kg");
        }
    }
}
