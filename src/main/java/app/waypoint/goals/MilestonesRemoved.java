package app.waypoint.goals;

import java.util.List;

/**
 * Published when milestones disappear, because one was deleted or its whole goal was.
 * Other modules use it to clean up records that point at these milestones, such as tasks.
 */
public record MilestonesRemoved(List<Long> milestoneIds) {
}
