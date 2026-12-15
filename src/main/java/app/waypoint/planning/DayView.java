package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * In plain words: everything the Today page needs for one day, sent in one reply.
 *
 * @param date           the day shown
 * @param week           the week the day is in, such as "2027-W03"
 * @param today          true only when this day is today
 * @param tasks          the day's tasks, in the order you dragged them into
 * @param priorities     ids of the day's top 3, in order
 * @param weekPriorities the week's top 5 as full tasks, for the "this week" strip
 * @param rating         the "How was your day?" stars (1 to 5), or null when not rated
 * @param note           the optional one line about the day, or null
 * @param carryForward   this week's other tasks from earlier days that aren't done yet, offered to bring here
 * @param listNumbers    for each of the day's tasks, its number on its month's Backlog Tasks List (for the
 *                       hover text "Task 12 in December's Backlog Tasks List")
 */
record DayView(LocalDate date, String week, boolean today, List<TaskView> tasks, List<Long> priorities,
        List<TaskView> weekPriorities, Integer rating, String note,
        List<TaskView> carryForward, Map<Long, Integer> listNumbers) {
}
