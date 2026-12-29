package app.waypoint.planning;

import app.waypoint.system.NotFoundException;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * In plain words: reads and saves {@link Task}s in the {@code task} table.
 *
 * <p>Tasks new to a day show in the order they were made. That is their list number, not their id: tasks made on the
 * iPhone have the ids -1, -2, …, which would come out backwards.
 *
 * <p>This is the only class that talks to the database about tasks. Spring Data writes the
 * actual database code: for a method like {@code countByMilestoneId} it works out the query from the name,
 * and for the others it runs the query written above the method.
 */
interface TaskRepository extends JpaRepository<Task, Long> {

    /** The task with this id, or a clear "Task 42 not found" error (shown to the screen as a 404). */
    default Task get(long id) {
        return findById(id).orElseThrow(() -> new NotFoundException("Task", id));
    }

    List<Task> findByMilestoneIdInOrderBySortOrderAscIdAsc(Collection<Long> milestoneIds);

    long countByMilestoneId(Long milestoneId);

    @Modifying
    @Query("delete from Task t where t.milestoneId in :ids")
    void deleteByMilestoneIds(Collection<Long> ids);

    /**
     * The month backlog: tasks for that month, whether or not they are planned into a week yet. Day-to-day
     * activities are left out: the Month Planner shows only planned work.
     */
    @Query("select t from Task t where t.planMonth = :month and t.status <> app.waypoint.planning.TaskStatus.DROPPED"
            + " and t.kind = app.waypoint.planning.TaskKind.TASK order by t.id")
    List<Task> findMonthTasks(String month);

    /**
     * The month's Backlog Tasks List, numbered like a notebook: every task of the month in the order it joined
     * the list, cancelled (dropped) ones included. Day-to-day activities are left out.
     */
    @Query("select t from Task t where t.planMonth = :month and t.kind = app.waypoint.planning.TaskKind.TASK"
            + " order by t.listOrder, t.id")
    List<Task> findMonthList(String month);

    /** The next free line number for a Backlog Tasks List (one more than the biggest in use). */
    @Query("select coalesce(max(t.listOrder), 0) + 1 from Task t")
    int nextListOrder();

    /**
     * Tasks still to do (or in progress) from months before this one, oldest month first. They wait there until the
     * owner brings them into a month; nothing moves them by itself.
     */
    @Query("select t from Task t where t.planMonth < :month and t.kind = app.waypoint.planning.TaskKind.TASK"
            + " and t.status in (app.waypoint.planning.TaskStatus.OPEN, app.waypoint.planning.TaskStatus.IN_PROGRESS)"
            + " order by t.planMonth, t.listOrder, t.id")
    List<Task> findOpenBeforeMonth(String month);

    /**
     * Tasks of this month still to do (or in progress) that sit in a week before {@code week}: last week's
     * unfinished work, waiting for "Carry to This Week" or "Leave in Backlog".
     */
    @Query("select t from Task t where t.planMonth = :month and t.plannedWeek < :week"
            + " and t.kind = app.waypoint.planning.TaskKind.TASK"
            + " and t.status in (app.waypoint.planning.TaskStatus.OPEN, app.waypoint.planning.TaskStatus.IN_PROGRESS)"
            + " order by t.plannedWeek, t.listOrder, t.id")
    List<Task> findNotFinishedInEarlierWeeks(String month, String week);

    /** The steps of the user's own monthly goal, in their order. */
    @Query("select t from Task t where t.monthGoalId = :goalId and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.sortOrder, t.id")
    List<Task> findSteps(long goalId);

    /** The tasks of a milestone (the steps of a monthly goal linked to it), in their order. */
    @Query("select t from Task t where t.milestoneId = :milestoneId and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.sortOrder, t.id")
    List<Task> findMilestoneSteps(long milestoneId);

    @Modifying
    @Query("update Task t set t.monthGoalId = null where t.monthGoalId = :goalId")
    void detachFromMonthGoal(long goalId);

    /** A week's tasks (not its day-to-day activities, which belong only to the Today page), in day order. */
    @Query("select t from Task t where t.plannedWeek = :week and t.status <> app.waypoint.planning.TaskStatus.DROPPED"
            + " and t.kind = app.waypoint.planning.TaskKind.TASK order by t.plannedDate, t.dayOrder, t.listOrder, t.id")
    List<Task> findByWeek(String week);

    @Query("select t from Task t where t.plannedDate = :day and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.dayOrder, t.listOrder, t.id")
    List<Task> findByDay(LocalDate day);

    /**
     * Unfinished top 3 tasks from days before this one. They stay there until you move them, and are listed on
     * the Week page. Other tasks and day-to-day activities that weren't done simply stay on their day.
     */
    @Query(value = """
            select t.* from task t where t.planned_date < :day and t.status in ('OPEN', 'IN_PROGRESS') and t.kind = 'TASK'
            and exists (select 1 from day_priority dp where dp.task_id = t.id and dp.day = t.planned_date)
            order by t.planned_date, t.id""", nativeQuery = true)
    List<Task> findUnfinishedPrioritiesBefore(String day);

    /**
     * Unfinished "other" tasks (not a top 3 on their day, and not a day-to-day activity) planned on a day from
     * {@code from} up to the day before {@code before}. Nothing moves them: the Today page offers to carry them
     * forward, and the week opened big lists the ones left over from earlier weeks as still pending.
     */
    @Query(value = """
            select t.* from task t where t.planned_date >= :from and t.planned_date < :before
            and t.status in ('OPEN', 'IN_PROGRESS') and t.kind = 'TASK'
            and not exists (select 1 from day_priority dp where dp.task_id = t.id and dp.day = t.planned_date)
            order by t.planned_date, t.day_order, t.list_order, t.id""", nativeQuery = true)
    List<Task> findUnfinishedOtherTasks(String from, String before);
}
