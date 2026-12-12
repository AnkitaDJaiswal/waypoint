package app.waypoint.planning;

import java.time.LocalDate;

/** A task as the screens see it. */
record TaskView(Long id, String title, String notes, TaskStatus status, Long milestoneId, Long lifeAreaId,
        String backlogMonth, String plannedWeek, LocalDate plannedDate, LocalDate doneDate, Long monthGoalId) {

    static TaskView of(Task t) {
        return new TaskView(t.getId(), t.getTitle(), t.getNotes(), t.getStatus(), t.getMilestoneId(),
                t.getLifeAreaId(), t.getBacklogMonth(), t.getPlannedWeek(), t.getPlannedDate(), t.getDoneDate(), t.getMonthGoalId());
    }
}
