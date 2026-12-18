package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: everything the Week Planning tab shows for one week, worked out by the server so the screen
 * only has to draw it.
 *
 * <pre>
 *   ‹ › Dec-Week-3 – Tasks   #W51 14 to 20 Dec   This Week   2 of 7 done   [☰ Pick From Backlog 17]
 *   [ Week Top 5 Priorities ]  [ Other Important Tasks ]
 *   [ Mon | Tue | Wed | Thu | Fri | Sat | Sun ]   filter: All Tasks | Week Top 5 | Day's Top 3
 * </pre>
 *
 * @param box                     the week's header numbers: dates, badge, done count, Top 5 and Other ids, and
 *                                where its unfinished tasks went ("↪ Carried to Week 3")
 * @param month                   the month this week belongs to (the month of its Thursday)
 * @param topFive                 the Week Top 5 Priorities, first to last
 * @param others                  the Other Important Tasks, numbered 1, 2, 3 in day order
 * @param days                    Monday to Sunday, each with its tasks for the three filters
 * @param noDay                   how many unfinished tasks of the week have no day yet
 * @param pickable                the month's backlog tasks that are not in any week yet and still need work,
 *                                with their list numbers: what "Pick From Backlog" offers
 * @param notFinishedEarlier      this month's tasks still open in an earlier week (only shown on this week):
 *                                the red "→ Carry to This Week / Leave in Backlog" line
 * @param unfinishedTopThree      Top 3 tasks from earlier days that were not finished
 * @param pendingFromEarlierWeeks other tasks not finished in the week they were planned for
 */
record WeekPlanView(WeekBox box, String month, List<TaskView> topFive, List<NumberedTask> others, List<Day> days,
        int noDay, List<NumberedTask> pickable, List<TaskView> notFinishedEarlier, List<TaskView> unfinishedTopThree,
        List<TaskView> pendingFromEarlierWeeks) {

    /**
     * One day column, with its tasks ready for each choice of the Days filter.
     *
     * @param date        the day
     * @param today       true for today (drawn with a blue ring)
     * @param all         every task of the week planned on this day, in day order
     * @param weekTopFive only the week's Top 5 priorities planned on this day
     * @param dayTopThree the day's own Top 3, as picked on the Today page (it can hold tasks that are not in the
     *                    week's Top 5)
     */
    record Day(LocalDate date, boolean today, List<TaskView> all, List<TaskView> weekTopFive,
            List<TaskView> dayTopThree) {
    }
}
