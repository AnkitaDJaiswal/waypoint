package app.waypoint.goals;

import java.util.List;

/**
 * Works out where a numeric goal stands from its logged entries.
 *
 * <p>Entries are replayed in date order: ADD adds to the running total, SET replaces it.
 * Percent is measured from the start value to the target, so it also works for goals that go
 * down, such as a weight target below the starting weight.
 */
final class GoalProgress {

    private GoalProgress() {
    }

    static double currentValue(double startValue, List<ProgressEntry> entriesInDateOrder) {
        double value = startValue;
        for (ProgressEntry e : entriesInDateOrder) {
            value = e.getKind() == ProgressKind.SET ? e.getAmount() : value + e.getAmount();
        }
        return value;
    }

    /** Percent from start to target, between 0 and 100; null when the goal has no number target. */
    static Integer percent(double startValue, Double targetValue, double current) {
        if (targetValue == null || targetValue == startValue) {
            return null;
        }
        double fraction = (current - startValue) / (targetValue - startValue);
        return (int) Math.round(Math.max(0, Math.min(1, fraction)) * 100);
    }
}
