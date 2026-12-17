package app.waypoint.planning;

import java.util.List;
import java.util.Map;

/**
 * In plain words: everything the Month Planner page needs for one month, sent in one reply.
 *
 * @param month                the month shown, such as "2027-01"
 * @param weeks                the weeks that belong to this month (the drop targets for dragging tasks)
 * @param tasks                every task of the month, whether or not it is in a week yet
 * @param list                 the numbered Backlog Tasks List: every task of the month in the order it joined the
 *                             list, cancelled ones included (they stay on the list, like a crossed-out line)
 * @param listCounts           the numbers on the list's status filter
 * @param weekBoxes            each week of the month as the week box shows it (Top 5, others, progress, carries)
 * @param startWeek            the week the week box opens on: this week, or the month's first week
 * @param fromEarlierMonths    tasks still open from earlier months. Shown only on this month and later ones, so
 *                             you decide where they go ("Bring All" moves them here).
 * @param notFinishedEarlierWeeks tasks of this month still open in a week before this week (the red "not finished"
 *                             box on this week). Empty when this week is not in the month.
 * @param carries              what was decided about unfinished tasks of the month's weeks ("Carried to Week 3")
 * @param rating               the "How was your month?" stars (1 to 5), or null when not rated
 * @param note                 the optional one line about the month, or null
 * @param goals                the month's Top 3 Goals with their steps
 * @param weekTopFive          for each week, its Top 5 priority task ids, first to last
 * @param progress             the Month Progress card's numbers (ring %, done, not planned, days left)
 */
record MonthPlanView(String month, List<WeekRef> weeks, List<TaskView> tasks, List<TaskView> list,
        ListCounts listCounts, List<WeekBox> weekBoxes, String startWeek, List<TaskView> fromEarlierMonths, List<TaskView> notFinishedEarlierWeeks, List<WeekCarries.Carry> carries,
        Integer rating, String note, List<MonthGoalService.MonthGoalView> goals,
        Map<String, List<Long>> weekTopFive, MonthProgress progress) {
}
