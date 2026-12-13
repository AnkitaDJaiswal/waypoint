package app.waypoint.planning;

import java.util.List;
import java.util.Map;

/**
 * In plain words: everything the Month Planner page needs for one month, sent in one reply.
 *
 * @param month                the month shown, such as "2027-01"
 * @param weeks                the weeks that belong to this month (the drop targets for dragging tasks)
 * @param tasks                every task of the month, whether or not it is in a week yet
 * @param unfinishedPriorities top 3 tasks from days in earlier months that were never finished. Shown only on this
 *                             month and later ones, so you decide where they go ("Bring All" moves them here).
 * @param rating               the "How was your month?" stars (1 to 5), or null when not rated
 * @param note                 the optional one line about the month, or null
 * @param goals                the month's Top 3 Goals with their steps
 * @param weekTopThree         for each week, the tasks that were in a day's top 3 that week (for the
 *                             "Only Top 3 Priorities" switch)
 */
record MonthPlanView(String month, List<WeekRef> weeks, List<TaskView> tasks, List<TaskView> unfinishedPriorities,
        Integer rating, String note, List<MonthGoalService.MonthGoalView> goals,
        Map<String, List<Long>> weekTopThree) {
}
