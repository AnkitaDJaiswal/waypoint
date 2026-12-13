package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: a read-only copy of a task, as the screens receive it.
 *
 * <p>The screens never get the {@link Task} itself, only this snapshot. So nothing outside the
 * Planning module can change a task by accident, and the database object can change shape without breaking
 * the screens.
 */
record TaskView(Long id, String title, String notes, TaskStatus status, Long milestoneId, Long lifeAreaId,
        String planMonth, String plannedWeek, LocalDate plannedDate, LocalDate doneDate, Long monthGoalId,
        TaskKind kind) {

    static TaskView of(Task t) {
        return new TaskView(t.getId(), t.getTitle(), t.getNotes(), t.getStatus(), t.getMilestoneId(),
                t.getLifeAreaId(), t.getPlanMonth(), t.getPlannedWeek(), t.getPlannedDate(), t.getDoneDate(), t.getMonthGoalId(),
                t.getKind());
    }

    static List<TaskView> all(List<Task> tasks) {
        return tasks.stream().map(TaskView::of).toList();
    }
}
