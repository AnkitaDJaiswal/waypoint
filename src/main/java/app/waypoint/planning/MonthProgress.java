package app.waypoint.planning;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/**
 * In plain words: the numbers on the "Month Progress" card of the Goal Setting tab: the ring's %, "9/27 tasks
 * done", how many tasks are not in a week yet, and how many days are left. Worked out by the server, so the
 * screen only draws them.
 *
 * @param done        tasks done this month
 * @param total       tasks this month, without cancelled ones
 * @param percent     done out of total, rounded to a whole number (0 when there are no tasks)
 * @param notPlanned  tasks still to do that are not in any week yet
 * @param daysInMonth how many days the month has
 * @param daysLeft    days left including today, only for the current month (null for other months)
 */
record MonthProgress(int done, int total, int percent, int notPlanned, int daysInMonth, Integer daysLeft) {

    static MonthProgress of(YearMonth month, List<Task> tasks, LocalDate today) {
        int done = (int) tasks.stream().filter(t -> t.getStatus() == TaskStatus.DONE).count();
        int notPlanned = (int) tasks.stream().filter(t -> t.getPlannedWeek() == null && t.getStatus().isActive()).count();
        Integer daysLeft = YearMonth.from(today).equals(month) ? month.lengthOfMonth() - today.getDayOfMonth() + 1 : null;
        return new MonthProgress(done, tasks.size(), percent(done, tasks.size()), notPlanned, month.lengthOfMonth(), daysLeft);
    }

    /** Whole-number percentage, rounded half up like the screen always showed it. */
    static int percent(int done, int total) {
        return total == 0 ? 0 : Math.round(done * 100f / total);
    }
}
