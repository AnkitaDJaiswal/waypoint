package app.waypoint.planning;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByMilestoneIdInOrderBySortOrderAscIdAsc(Collection<Long> milestoneIds);

    long countByMilestoneId(Long milestoneId);

    @Modifying
    @Query("delete from Task t where t.milestoneId in :ids")
    void deleteByMilestoneIds(Collection<Long> ids);

    /** The month backlog: tasks for that month, whether or not they are planned into a week yet. */
    @Query("select t from Task t where t.planMonth = :month and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.id")
    List<Task> findMonthTasks(String month);

    /** The steps of the user's own monthly goal, in their order. */
    @Query("select t from Task t where t.monthGoalId = :goalId and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.sortOrder, t.id")
    List<Task> findSteps(long goalId);

    /** The tasks of a milestone (the steps of a monthly goal linked to it), in their order. */
    @Query("select t from Task t where t.milestoneId = :milestoneId and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.sortOrder, t.id")
    List<Task> findMilestoneSteps(long milestoneId);

    @Modifying
    @Query("update Task t set t.monthGoalId = null where t.monthGoalId = :goalId")
    void detachFromMonthGoal(long goalId);

    @Query("select t from Task t where t.plannedWeek = :week and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.plannedDate, t.dayOrder, t.id")
    List<Task> findByWeek(String week);

    @Query("select t from Task t where t.plannedDate = :day and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.dayOrder, t.id")
    List<Task> findByDay(LocalDate day);

    /**
     * Unfinished top 3 tasks from days before this one. They stay there until you move them, and are listed on
     * the Week page. Other tasks and activities that weren't done simply stay on their day.
     */
    @Query(value = """
            select t.* from task t where t.planned_date < :day and t.status in ('OPEN', 'IN_PROGRESS')
            and exists (select 1 from day_priority dp where dp.task_id = t.id and dp.day = t.planned_date)
            order by t.planned_date, t.id""", nativeQuery = true)
    List<Task> findUnfinishedPrioritiesBefore(String day);
}
