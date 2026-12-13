package app.waypoint.planning;

import java.util.List;

/**
 * In plain words: everything the Week page needs for one week, sent in one reply.
 *
 * @param week              which week, with its first and last day
 * @param month             the month this week belongs to (the month of its Thursday)
 * @param tasks             every task planned into the week, sorted by day and then by your order
 * @param priorities        ids of the week's top 5, in order
 * @param unfinishedEarlier top 3 tasks from days before today that were not finished, so you can decide where
 *                          they go next. Empty for a week that is already over.
 */
record WeekView(WeekRef week, String month, List<TaskView> tasks, List<Long> priorities,
        List<TaskView> unfinishedEarlier,
        List<TaskView> pendingFromEarlierWeeks) {
}
