package app.waypoint.planning;

import java.util.List;

/**
 * In plain words: the numbers on the Backlog Tasks List: the filter ("All 43 | To Do 30 | In Progress 1 |
 * Done 10 | Cancelled 2") and the "12/41 Tasks Planned" count in its title. Counted by the server, never by
 * the screen.
 *
 * @param planned tasks that sit in a week, not counting cancelled ones
 * @param active  every task that is not cancelled (the "/41" of "12/41 Tasks Planned")
 */
record ListCounts(int all, int toDo, int inProgress, int done, int cancelled, int planned, int active) {

    static ListCounts of(List<Task> list) {
        int cancelled = count(list, TaskStatus.DROPPED);
        int planned = (int) list.stream()
                .filter(t -> t.getStatus() != TaskStatus.DROPPED && t.getPlannedWeek() != null).count();
        return new ListCounts(list.size(), count(list, TaskStatus.OPEN), count(list, TaskStatus.IN_PROGRESS),
                count(list, TaskStatus.DONE), cancelled, planned, list.size() - cancelled);
    }

    private static int count(List<Task> list, TaskStatus status) {
        return (int) list.stream().filter(t -> t.getStatus() == status).count();
    }
}
