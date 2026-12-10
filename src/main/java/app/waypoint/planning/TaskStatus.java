package app.waypoint.planning;

import java.util.Set;

/** OPEN is to do, IN_PROGRESS is started, DONE is finished; DROPPED means decided against, kept for history. */
public enum TaskStatus {
    OPEN, IN_PROGRESS, DONE, DROPPED;

    /** Still needs work. */
    static final Set<TaskStatus> ACTIVE = Set.of(OPEN, IN_PROGRESS);
}
