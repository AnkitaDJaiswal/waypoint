package app.waypoint.planning;

import app.waypoint.system.NotFoundException;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Reads and saves {@link Task}s in the {@code task} table.
 *
 * <p>In plain words: this is the only class that talks to the database about tasks. Spring Data writes the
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

    /** The month backlog: tasks for that month, whether or not they are planned into a week yet. */
    @Query("select t from Task t where t.backlogMonth = :month and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.id")
    List<Task> findBacklog(String month);

    /** Open tasks from earlier months that were never planned into a week. */
    @Query("""
            select t from Task t where t.backlogMonth < :month and t.plannedWeek is null
            and t.status in (app.waypoint.planning.TaskStatus.OPEN, app.waypoint.planning.TaskStatus.IN_PROGRESS)
            order by t.backlogMonth, t.id""")
    List<Task> findLeftoverBacklog(String month);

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
