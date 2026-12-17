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

/**
 * In plain words: the task keeper. It handles the life of a single task: create it, edit it, tag it, delete it,
 * and list the tasks under some milestones. Where the task sits in time is handled by {@link TaskMoveService}.
 */
@Service
@Transactional
class TaskService {

    private final TaskRepository tasks;
    private final GoalsApi goals;
    private final Priorities priorities;
    private final Clock clock;

    TaskService(TaskRepository tasks, GoalsApi goals, Priorities priorities, Clock clock) {
        this.tasks = tasks;
        this.goals = goals;
        this.priorities = priorities;
        this.clock = clock;
    }

    /** Tasks under these milestones, in their saved order. Used by the Goals screens. */
    @Transactional(readOnly = true)
    List<TaskView> forMilestones(Collection<Long> milestoneIds) {
        if (milestoneIds.isEmpty()) {
            return List.of();
        }
        return TaskView.all(tasks.findByMilestoneIdInOrderBySortOrderAscIdAsc(milestoneIds));
    }

    /**
     * Creates a task. It goes onto {@code plannedDate} when one is given, otherwise into the month backlog
     * ({@code planMonth}, or the current month when that is empty too). A {@code kind} of ACTIVITY makes it a
     * day-to-day activity, which needs a day.
     */
    TaskView create(String title, Long milestoneId, Long lifeAreaId, String planMonth, LocalDate plannedDate,
            TaskKind kind) {
        requireTitle(title);
        int position = milestoneId == null ? 0 : (int) tasks.countByMilestoneId(milestoneId);
        String month = monthOrNull(planMonth);
        if (month == null && plannedDate == null) {
            month = YearMonth.now(clock).toString();
        }
        Task task = new Task(title, milestoneId, lifeAreaId, month, position);
        // Like writing on the next free line of the notebook: a new task joins the end of its month's list
        task.setListOrder(tasks.nextListOrder());
        if (plannedDate != null) {
            task.planForDay(plannedDate);
        }
        if (kind != null) {
            task.setKind(kind);
        }
        return TaskView.of(tasks.save(task));
    }

    /** Changes only the fields that were sent; a field left out (null) stays as it is. */
    TaskView update(long id, String title, String notes, TaskStatus status, String planMonth, TaskKind kind) {
        Task task = tasks.get(id);
        if (title != null) {
            requireTitle(title);
            task.rename(title);
        }
        if (notes != null) {
            task.setNotes(notes);
        }
        if (status != null) {
            task.setStatus(status, LocalDate.now(clock));
        }
        if (planMonth != null) {
            task.setPlanMonth(monthOrNull(planMonth));
        }
        if (kind != null && kind != task.getKind()) {
            task.setKind(kind);
            // An activity is never a priority, so it leaves any week top 5 or day top 3 it was on.
            if (task.isActivity()) {
                priorities.keepOnlyIn(id, null, null);
            }
        }
        return TaskView.of(task);
    }

    /** Sets the task's tag (a life area), or removes it when {@code lifeAreaId} is null. */
    TaskView tag(long id, Long lifeAreaId) {
        Task t = tasks.get(id);
        if (lifeAreaId != null && goals.lifeAreas().stream().noneMatch(a -> a.id() == lifeAreaId)) {
            throw new NotFoundException("Life area", lifeAreaId);
        }
        t.setLifeAreaId(lifeAreaId);
        return TaskView.of(t);
    }

    void delete(long id) {
        tasks.delete(tasks.get(id));
    }

    /**
     * Listens for the Goals module's "milestones removed" message and deletes the tasks under those milestones.
     *
     * <p>In plain words: Goals never calls Planning. It just announces that milestones are gone; Spring sees
     * the {@code @EventListener} here and calls this method straight away, inside the same save. If this
     * failed, the milestone delete would be undone too, so no task is left pointing at a missing milestone.
     */
    @EventListener
    void on(MilestonesRemoved event) {
        tasks.deleteByMilestoneIds(event.milestoneIds());
    }

    private static void requireTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Title is required");
        }
    }

    /** "2027-01" as given, or null for an empty value. A badly written month is refused. */
    private static String monthOrNull(String month) {
        return month == null || month.isBlank() ? null : Calendar.parseMonth(month).toString();
    }
}
