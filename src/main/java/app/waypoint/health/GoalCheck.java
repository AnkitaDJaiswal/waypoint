package app.waypoint.health;

import java.time.LocalTime;

/**
 * In plain words: decides which of the day's goals are met. Kept on the server, so every screen shows the same
 * green ticks and nothing is counted twice.
 */
final class GoalCheck {

    private GoalCheck() {
    }

    /** Which goals the day met. An empty value never counts as met. */
    record Met(boolean water, boolean wake, boolean sleep, boolean calories, boolean protein, boolean steps) {
    }

    static Met of(HealthLog log, HealthTargets t) {
        return new Met(
                log.water() >= t.waterGlasses(),
                log.wake() != null && !LocalTime.parse(log.wake()).isAfter(LocalTime.parse(t.wakeBy())),
                log.sleep() != null && minutesAfterNoon(log.sleep()) <= minutesAfterNoon(t.sleepBy()),
                log.calories() != null && log.calories() > 0 && log.calories() <= t.caloriesMax(),
                log.protein() != null && log.protein() >= t.proteinMin(),
                log.steps() != null && log.steps() >= t.stepsMin());
    }

    /**
     * Bedtimes cross midnight, so they are compared on a clock that starts at noon: 22:30 comes before 23:00,
     * and 00:30 comes after it (later, not earlier).
     */
    static int minutesAfterNoon(String time) {
        LocalTime t = LocalTime.parse(time);
        int minutes = t.getHour() * 60 + t.getMinute();
        return (minutes - 12 * 60 + 24 * 60) % (24 * 60);
    }
}
