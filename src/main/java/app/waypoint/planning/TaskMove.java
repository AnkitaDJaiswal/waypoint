package app.waypoint.planning;

/**
 * In plain words: the five ways a task can move. Each move knows how to carry itself out.
 *
 * <p>Instead of one long "if the move is WEEK do this, if it is DAY do that" block, every kind
 * of move is its own small piece of code below. Adding a new kind of move means adding one entry here; nothing
 * else needs to change. (This is the open/closed principle, using polymorphism: each entry overrides
 * {@link #apply}.)
 */
enum TaskMove {

    /** Into a week (needs {@code week}). */
    WEEK {
        @Override
        TaskView apply(TaskMoveService moves, long taskId, MoveRequest request) {
            return moves.toWeek(taskId, request.week());
        }
    },

    /** Onto a day (needs {@code date}). */
    DAY {
        @Override
        TaskView apply(TaskMoveService moves, long taskId, MoveRequest request) {
            if (request.date() == null) {
                throw new IllegalArgumentException("Pick a day");
            }
            return moves.toDay(taskId, request.date());
        }
    },

    /** Off its day, staying in its week. */
    UNPLAN_DAY {
        @Override
        TaskView apply(TaskMoveService moves, long taskId, MoveRequest request) {
            return moves.offDay(taskId);
        }
    },

    /** Back to the current month's backlog. */
    BACKLOG {
        @Override
        TaskView apply(TaskMoveService moves, long taskId, MoveRequest request) {
            return moves.toBacklog(taskId);
        }
    },

    /** Into a given month's backlog (needs {@code month}); for unfinished tasks from earlier months. */
    MONTH {
        @Override
        TaskView apply(TaskMoveService moves, long taskId, MoveRequest request) {
            return moves.toMonth(taskId, request.month());
        }
    };

    /** Carries out this move for one task and returns the task as it is afterwards. */
    abstract TaskView apply(TaskMoveService moves, long taskId, MoveRequest request);

    /** Finds the move by its name, such as "WEEK". An unknown or missing name is a clear error, not a crash. */
    static TaskMove named(String name) {
        for (TaskMove move : values()) {
            if (move.name().equals(name)) {
                return move;
            }
        }
        throw new IllegalArgumentException("Unknown move: " + name);
    }
}
