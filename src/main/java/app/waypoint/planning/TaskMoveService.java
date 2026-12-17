package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the mover. It moves tasks between the month backlog, a week and a day. Every drag on the Backlog, Week and Today pages ends up here. The task itself knows how
 * its month, week and day change together (see {@link Task}); this class adds the one thing the task can't do
 * alone: taking it off any top 5 or top 3 list it no longer belongs to.
 *
 * <p>Nothing here runs by itself. A task only moves when you ask for it.
 */
@Service
@Transactional
class TaskMoveService {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final Clock clock;

    TaskMoveService(TaskRepository tasks, Priorities priorities, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.clock = clock;
    }

    /** Into a week. Its day is kept only if it falls inside that week. */
    TaskView toWeek(long taskId, String weekText) {
        String week = Calendar.validWeek(weekText);
        Task task = tasks.get(taskId);
        task.planForWeek(week);
        priorities.keepOnlyIn(taskId, week, task.getPlannedDate());
        return TaskView.of(task);
    }

    /** Onto a day. Its week and month follow the day. */
    TaskView toDay(long taskId, LocalDate day) {
        Task task = tasks.get(taskId);
        task.planForDay(day);
        priorities.keepOnlyIn(taskId, task.getPlannedWeek(), day);
        return TaskView.of(task);
    }

    /** Off its day, but still in its week. */
    TaskView offDay(long taskId) {
        Task task = tasks.get(taskId);
        task.unplanDay();
        priorities.keepOnlyIn(taskId, task.getPlannedWeek(), null);
        return TaskView.of(task);
    }

    /** Back to the month backlog. A task from an earlier month comes forward to the current month. */
    TaskView toBacklog(long taskId) {
        return toMonth(taskId, YearMonth.now(clock));
    }

    /** Into a given month's backlog; used to pull an unfinished task from an earlier month forward. */
    TaskView toMonth(long taskId, String monthText) {
        return toMonth(taskId, Calendar.parseMonth(monthText));
    }

    /**
     * "Bring All": moves every task still open from earlier months into this month's Backlog Tasks List, in one
     * step (so one Undo puts them all back). Only ever runs because you pressed the button.
     */
    void bringUnfinishedInto(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        for (Task task : tasks.findOpenBeforeMonth(month.toString())) {
            toMonth(task.getId(), month);
        }
    }

    private TaskView toMonth(long taskId, YearMonth month) {
        Task task = tasks.get(taskId);
        if (task.backToBacklog(month.toString())) {
            // A task from an earlier month joins the END of this month's list, like a new line in the notebook
            task.setListOrder(tasks.nextListOrder());
        }
        priorities.keepOnlyIn(taskId, null, null);
        return TaskView.of(task);
    }
}
