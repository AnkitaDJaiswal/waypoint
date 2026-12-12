package app.waypoint.planning;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.MilestonesRemoved;
import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** In plain words: the task keeper. Creates, changes and deletes single tasks. */
@Service
@Transactional
class TaskService {

    private final TaskRepository tasks;
    private final GoalsApi goals;
    private final Clock clock;

    TaskService(TaskRepository tasks, GoalsApi goals, Clock clock) {
        this.tasks = tasks;
        this.goals = goals;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<TaskView> forMilestones(Collection<Long> milestoneIds) {
        if (milestoneIds.isEmpty()) {
            return List.of();
        }
        return tasks.findByMilestoneIdInOrderBySortOrderAscIdAsc(milestoneIds).stream().map(TaskView::of).toList();
    }

    TaskView create(String title, Long milestoneId, Long lifeAreaId, String backlogMonth, LocalDate plannedDate) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Title is required");
        }
        int next = milestoneId == null ? 0 : (int) tasks.countByMilestoneId(milestoneId);
        String month = validMonth(backlogMonth);
        if (month == null && plannedDate == null) {
            month = YearMonth.now(clock).toString();
        }
        Task task = new Task(title, milestoneId, lifeAreaId, month, next);
        if (plannedDate != null) {
            task.planForDay(plannedDate);
        }
        return TaskView.of(tasks.save(task));
    }

    TaskView update(long id, String title, String notes, TaskStatus status, String backlogMonth) {
        Task t = find(id);
        if (title != null) {
            if (title.isBlank()) {
                throw new IllegalArgumentException("Title is required");
            }
            t.rename(title);
        }
        if (notes != null) {
            t.setNotes(notes);
        }
        if (status != null) {
            t.setStatus(status, LocalDate.now(clock));
        }
        if (backlogMonth != null) {
            t.setBacklogMonth(backlogMonth.isBlank() ? null : validMonth(backlogMonth));
        }
        return TaskView.of(t);
    }

    /** Sets the task's tag (a life area), or removes it when {@code lifeAreaId} is null. */
    TaskView tag(long id, Long lifeAreaId) {
        Task t = find(id);
        if (lifeAreaId != null && goals.lifeAreas().stream().noneMatch(a -> a.id() == lifeAreaId)) {
            throw new NotFoundException("Life area", lifeAreaId);
        }
        t.setLifeAreaId(lifeAreaId);
        return TaskView.of(t);
    }

    void delete(long id) {
        tasks.delete(find(id));
    }

    /** Tasks under removed milestones go with them. */
    @EventListener
    void on(MilestonesRemoved event) {
        tasks.deleteByMilestoneIds(event.milestoneIds());
    }

    private Task find(long id) {
        return tasks.findById(id).orElseThrow(() -> new NotFoundException("Task", id));
    }

    private static String validMonth(String month) {
        if (month == null || month.isBlank()) {
            return null;
        }
        try {
            return YearMonth.parse(month).toString();
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }
}
