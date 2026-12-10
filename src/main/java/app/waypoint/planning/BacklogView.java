package app.waypoint.planning;

import java.util.List;

/**
 * Everything the Backlog page needs for one month, sent in one reply.
 *
 * @param month     the month shown, such as "2027-01"
 * @param weeks     the weeks that belong to this month (the drop targets for dragging tasks)
 * @param tasks     the month's backlog, whether or not a task is in a week yet
 * @param leftovers open tasks from earlier months that were never planned into a week
 */
record BacklogView(String month, List<WeekRef> weeks, List<TaskView> tasks, List<TaskView> leftovers) {
}
