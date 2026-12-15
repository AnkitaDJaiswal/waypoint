package app.waypoint.planning;

import java.util.List;

/**
 * In plain words: the numbers on the Backlog Tasks List filter ("All 43 | To Do 30 | In Progress 1 | Done 10 |
 * Cancelled 2"), counted by the server.
 */
record ListCounts(int all, int toDo, int inProgress, int done, int cancelled) {

    static ListCounts of(List<Task> list) {
        return new ListCounts(list.size(), count(list, TaskStatus.OPEN), count(list, TaskStatus.IN_PROGRESS),
                count(list, TaskStatus.DONE), count(list, TaskStatus.DROPPED));
    }

    private static int count(List<Task> list, TaskStatus status) {
        return (int) list.stream().filter(t -> t.getStatus() == status).count();
    }
}
