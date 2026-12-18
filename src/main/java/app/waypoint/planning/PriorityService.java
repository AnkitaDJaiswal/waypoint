package app.waypoint.planning;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: sets the week's top 5, the day's top 3, and the order of tasks on a day.
 *
 * <p>When you pick priorities, this class checks the limit, makes sure every chosen task is
 * actually in that week or on that day (moving it there if not), and then saves the list in order.
 * It returns the refreshed page so the screen can redraw straight away.
 */
@Service
@Transactional
class PriorityService {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final TaskMoveService moves;
    private final PlanningViewService views;
    private final TaskService taskService;

    PriorityService(TaskRepository tasks, Priorities priorities, TaskMoveService moves, PlanningViewService views,
            TaskService taskService) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.moves = moves;
        this.views = views;
        this.taskService = taskService;
    }

    /** The two parts of a week box. */
    enum Section { TOP_FIVE, OTHER }

    /**
     * What happened when a task was placed into a week.
     *
     * @param topFiveWasFull true when it was meant for the Top 5 but the Top 5 was full, so it joined the Other
     *                       Important Tasks instead
     * @param month          the refreshed Month Planner
     */
    record Placement(boolean topFiveWasFull, MonthPlanView month) {
    }

    /**
     * Puts a task from the Backlog Tasks List into a week: into its Top 5 (while there is room) or into its Other
     * Important Tasks. Used by dragging, by ★ / ☆ and by "→ This Week". The task is always one that is already on
     * a Backlog Tasks List: there is no way to create a task inside a week.
     */
    Placement placeInWeek(String weekText, long taskId, Section section) {
        String week = Calendar.validWeek(weekText);
        Task task = tasks.get(taskId);
        if (task.getStatus() == TaskStatus.DROPPED) {
            throw new IllegalArgumentException("This task is cancelled. Bring it back first.");
        }
        List<Long> top = new ArrayList<>(priorities.forWeek(week));
        boolean full = false;
        if (!week.equals(task.getPlannedWeek())) {
            moves.toWeek(taskId, week);
        }
        if (section == Section.TOP_FIVE && !top.contains(taskId)) {
            if (top.size() < Priorities.WEEK_LIMIT) {
                top.add(taskId);
            } else {
                full = true;
            }
        } else if (section == Section.OTHER) {
            top.remove(taskId);
        }
        priorities.setWeek(week, top);
        return new Placement(full, views.monthPlan(Calendar.monthOfWeek(week).toString()));
    }

    /**
     * "Pick From Backlog": puts several ticked tasks into a week at once, in the order given, with the same rules as
     * {@link #placeInWeek}. When the Top 5 fills up, the rest join the Other Important Tasks.
     */
    Placement placeAllInWeek(String weekText, List<Long> taskIds, Section section) {
        if (taskIds == null || taskIds.isEmpty()) {
            throw new IllegalArgumentException("Tick at least one task first.");
        }
        boolean full = false;
        Placement last = null;
        for (Long id : unique(taskIds)) {
            last = placeInWeek(weekText, id, section);
            full |= last.topFiveWasFull();
        }
        return new Placement(full, last.month());
    }

    /**
     * What "+ Add Priority" on the Today page did with a new task.
     *
     * @param task       the new task
     * @param listNumber its number on its month's Backlog Tasks List ("task 44")
     * @param month      that month, such as "2026-12"
     * @param day        the refreshed day
     */
    record NewPriority(TaskView task, int listNumber, String month, DayView day) {
    }

    /**
     * Creates a new task as one of the day's Top 3. Like every task, it also lands on its month's Backlog Tasks
     * List, at the end; the answer says which number it got, so the screen can tell the owner.
     */
    NewPriority addNewDayPriority(LocalDate day, String title) {
        List<Long> top = new ArrayList<>(priorities.forDay(day));
        if (top.size() >= Priorities.DAY_LIMIT) {
            throw new IllegalArgumentException("The Top 3 is full. Take one out first.");
        }
        TaskView created = taskService.create(title, null, null, null, day, null);
        top.add(created.id());
        priorities.setDay(day, top);
        int number = tasks.findMonthList(created.planMonth()).stream().map(Task::getId).toList().indexOf(created.id()) + 1;
        return new NewPriority(created, number, created.planMonth(), views.day(day));
    }

    /** Sets the week's top 5. A chosen task that isn't in the week yet is moved into it first. */
    WeekView setWeekPriorities(String weekText, List<Long> taskIds) {
        String week = Calendar.validWeek(weekText);
        List<Long> ids = withinLimit(taskIds, Priorities.WEEK_LIMIT, "week");
        for (Long id : ids) {
            if (!week.equals(tasks.get(id).getPlannedWeek())) {
                moves.toWeek(id, week);
            }
        }
        priorities.setWeek(week, ids);
        return views.week(week);
    }

    /** Sets the day's top 3. A chosen task that isn't on the day yet is moved onto it first. */
    DayView setDayPriorities(LocalDate day, List<Long> taskIds) {
        List<Long> ids = withinLimit(taskIds, Priorities.DAY_LIMIT, "day");
        for (Long id : ids) {
            if (tasks.get(id).isActivity()) {
                throw new IllegalArgumentException("A day-to-day activity can't be a top 3 priority");
            }
            if (!day.equals(tasks.get(id).getPlannedDate())) {
                moves.toDay(id, day);
            }
        }
        priorities.setDay(day, ids);
        return views.day(day);
    }

    /**
     * Saves the order of a day's tasks, as dragged on the Today page. The first id becomes position 0, the next 1,
     * and so on. Tasks left out keep their old position, which places them after the listed ones.
     */
    DayView setDayOrder(LocalDate day, List<Long> taskIds) {
        Map<Long, Task> onDay = tasks.findByDay(day).stream()
                .collect(Collectors.toMap(Task::getId, Function.identity()));
        int position = 0;
        for (Long id : unique(taskIds)) {
            Task task = onDay.get(id);
            if (task == null) {
                throw new IllegalArgumentException("Task " + id + " isn't planned for " + day);
            }
            task.setDayOrder(position++);
        }
        return views.day(day);
    }

    /** Removes repeated ids (the first one counts) and refuses a list longer than the limit. */
    private static List<Long> withinLimit(List<Long> ids, int limit, String period) {
        List<Long> unique = unique(ids);
        if (unique.size() > limit) {
            throw new IllegalArgumentException("Pick at most " + limit + " priorities for a " + period);
        }
        return unique;
    }

    private static List<Long> unique(List<Long> ids) {
        return new ArrayList<>(new LinkedHashSet<>(ids == null ? List.of() : ids));
    }
}
