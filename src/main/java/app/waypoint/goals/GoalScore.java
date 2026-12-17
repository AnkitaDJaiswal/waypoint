package app.waypoint.goals;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * In plain words: the goal's report card. Given a goal, its milestones and a way to read the goal's number on
 * any day, it works out the number today, the percent, each milestone's credit, and whether the goal is ahead,
 * on track or behind.
 *
 * <p><b>Milestone credit</b> (0 to 1). A milestone with a target number is judged on its own stretch: from the
 * previous milestone's target (or the start) to its own target, read on its date (or today, if that is earlier).
 * Example: 39 workouts by 31 March, 30 done by then = 30/39 = 0.77. It is <b>met</b> only at 1, so a missed
 * milestone is never marked met, but still adds its part. A milestone with no target number is 1 when ticked
 * done, else 0. Going down works too (80 kg → 78 kg).
 *
 * <p><b>Percent.</b> VALUE goals: start → target. MILESTONES goals: the average credit of all milestones
 * (4 milestones = 25% each).
 *
 * <p><b>Pace.</b> Compares the percent with how far through the goal's year today is: 5 points or more ahead is
 * AHEAD, within 5 points is ON_TRACK, else BEHIND.
 */
final class GoalScore {

    private GoalScore() {
    }

    /**
     * @param credits  each milestone's credit (0..1), by milestone id
     * @param expected percent of the year gone by (0..100)
     */
    record Result(double current, Integer percent, Map<Long, Double> credits, int expected, Pace pace) {

        boolean met(Milestone m) {
            Double c = credits.get(m.getId());
            return m.getTargetValue() == null ? m.isDone() : c != null && c >= 1;
        }
    }

    /** {@code milestones} must be in their screen order; {@code valueAt} gives the goal's number on a day. */
    static Result of(Goal g, List<Milestone> milestones, Function<LocalDate, Double> valueAt, LocalDate today) {
        LocalDate yearEnd = LocalDate.of(g.getYear(), 12, 31);
        double current = valueAt.apply(today.isAfter(yearEnd) ? yearEnd : today);

        Map<Long, Double> credits = new HashMap<>();
        double previous = g.getStartValue();
        double sum = 0;
        for (Milestone m : milestones) {
            double credit;
            if (m.getTargetValue() == null) {
                credit = m.isDone() ? 1 : 0;
            } else {
                LocalDate on = m.getTargetDate() == null || today.isBefore(m.getTargetDate()) ? today : m.getTargetDate();
                credit = stretch(previous, m.getTargetValue(), valueAt.apply(on));
                previous = m.getTargetValue();
            }
            credits.put(m.getId(), credit);
            sum += credit;
        }

        Integer percent = g.getProgressBy() == ProgressBy.MILESTONES
                ? (milestones.isEmpty() ? null : (int) Math.round(100 * sum / milestones.size()))
                : GoalProgress.percent(g.getStartValue(), g.getTargetValue(), current);
        int expected = expected(g.getYear(), today);
        return new Result(current, percent, credits, expected, pace(percent, expected));
    }

    /** How much of the stretch from {@code from} to {@code to} the value covers, between 0 and 1. */
    static double stretch(double from, double to, double value) {
        if (to == from) {
            return value == to ? 1 : 0;
        }
        return Math.max(0, Math.min(1, (value - from) / (to - from)));
    }

    /** Percent of the year gone by: 0 before it starts, 100 after it ends. */
    static int expected(int year, LocalDate today) {
        if (today.getYear() < year) {
            return 0;
        }
        if (today.getYear() > year) {
            return 100;
        }
        return (int) Math.round(100.0 * today.getDayOfYear() / today.lengthOfYear());
    }

    static Pace pace(Integer percent, int expected) {
        if (percent == null) {
            return null;
        }
        if (percent >= expected + 5) {
            return Pace.AHEAD;
        }
        return percent >= expected - 5 ? Pace.ON_TRACK : Pace.BEHIND;
    }
}
