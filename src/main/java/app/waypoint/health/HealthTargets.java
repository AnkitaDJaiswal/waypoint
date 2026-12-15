package app.waypoint.health;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.util.EnumSet;
import java.util.Set;

/**
 * In plain words: the owner's daily goals (8 to 10 glasses, wake by 6:30 ...), and which items she wants on Today.
 *
 * @param waterGlasses glasses to drink a day; also how many glasses the Today line shows
 * @param glassMl      size of one glass in ml, to show litres
 * @param wakeBy       wake up at or before this time
 * @param sleepBy      go to sleep at or before this time (late evening, or after midnight)
 * @param caloriesMax  eat at most this many kcal
 * @param proteinMin   eat at least this many grams of protein
 * @param stepsMin     walk at least this many steps
 * @param weighInDay   the day of the week she weighs herself
 * @param goalWeight   optional goal weight in kg
 * @param hidden       items she chose not to show on Today
 */
record HealthTargets(int waterGlasses, int glassMl, String wakeBy, String sleepBy, int caloriesMax, int proteinMin,
                     int stepsMin, DayOfWeek weighInDay, BigDecimal goalWeight, Set<HealthItem> hidden) {

    /** Used until the owner saves her own targets. */
    static final HealthTargets DEFAULTS = new HealthTargets(10, 250, "06:30", "23:00", 1800, 90, 8000,
            DayOfWeek.SATURDAY, null, Set.of());

    HealthTargets {
        Check.range("Water glasses a day", waterGlasses, 1, 20);
        Check.range("Glass size", glassMl, 50, 1000);
        wakeBy = require(Check.time("Wake up by", wakeBy), "Wake up by");
        sleepBy = require(Check.time("Sleep by", sleepBy), "Sleep by");
        Check.range("Total calories", caloriesMax, 500, 10_000);
        Check.range("Protein intake", proteinMin, 0, 500);
        Check.range("Total steps count", stepsMin, 0, 100_000);
        if (weighInDay == null) {
            throw new IllegalArgumentException("Pick a weigh-in day");
        }
        hidden = hidden == null || hidden.isEmpty() ? Set.of() : Set.copyOf(EnumSet.copyOf(hidden));
    }

    private static String require(String time, String name) {
        if (time == null) {
            throw new IllegalArgumentException(name + " needs a time");
        }
        return time;
    }
}
