package app.waypoint.planning;

import java.time.LocalDate;

/**
 * In plain words: the body of "move a task" ({@code POST /api/tasks/{id}/schedule}).
 *
 * @param to    which move, by name: WEEK, DAY, UNPLAN_DAY, BACKLOG or MONTH (see {@link TaskMove})
 * @param week  the target week, for WEEK
 * @param date  the target day, for DAY
 * @param month the target month, for MONTH
 */
record MoveRequest(String to, String week, LocalDate date, String month) {
}
