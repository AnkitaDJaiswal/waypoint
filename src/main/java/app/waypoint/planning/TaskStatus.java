package app.waypoint.planning;

/**
 * In plain words: where a task is in its life.
 *
 * <ul>
 *   <li>{@code OPEN}: still to do.</li>
 *   <li>{@code IN_PROGRESS}: started.</li>
 *   <li>{@code DONE}: finished. The task records the day it was finished.</li>
 *   <li>{@code DROPPED}: decided against. Kept for history but hidden from the planning pages.</li>
 * </ul>
 */
public enum TaskStatus {
    OPEN, IN_PROGRESS, DONE, DROPPED;

    /** Still needs work: to do or in progress. */
    public boolean isActive() {
        return this == OPEN || this == IN_PROGRESS;
    }
}
