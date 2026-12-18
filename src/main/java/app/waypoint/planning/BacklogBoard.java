package app.waypoint.planning;

import java.util.List;

/**
 * In plain words: the Month Backlog tab's list, already cut into columns by the server.
 *
 * <pre>
 *   sort LIST    one column: the whole notebook list
 *   sort STATUS  To Do | In Progress | Done | Cancelled
 *   sort WEEK    Week 1 | Week 2 | ... | Not Planned Yet
 * </pre>
 *
 * @param month   the month, such as "2026-12"
 * @param sort    how the list was cut
 * @param columns the columns, left to right; every task keeps its own list number
 */
record BacklogBoard(String month, BacklogSort sort, List<Column> columns) {

    /**
     * One column.
     *
     * @param key      a stable name for the screen ("OPEN", "2026-W51", "NOT_PLANNED", "ALL")
     * @param title    its heading, such as "In Progress" or "Week 3"
     * @param subtitle a small second part of the heading, such as "14 to 20 Dec" (empty when none)
     * @param tasks    its tasks, in list order
     */
    record Column(String key, String title, String subtitle, List<NumberedTask> tasks) {
    }
}
