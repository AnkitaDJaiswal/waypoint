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

    PriorityService(TaskRepository tasks, Priorities priorities, TaskMoveService moves, PlanningViewService views) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.moves = moves;
        this.views = views;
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
