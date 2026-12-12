package app.waypoint.planning;

import java.util.List;

/**
 * In plain words: the "Month at a Glance" calendar: every task planned into the month's weeks.
 *
 * @param month the month shown, such as "2027-01"
 * @param weeks the weeks that belong to this month
 * @param tasks every task planned into one of those weeks
 */
record CalendarView(String month, List<WeekRef> weeks, List<TaskView> tasks) {
}
