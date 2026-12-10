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
    @Query("select t from Task t where t.backlogMonth = :month and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.id")
    List<Task> findBacklog(String month);

    /** Open tasks from earlier months that were never planned into a week. */
    @Query("""
            select t from Task t where t.backlogMonth < :month and t.plannedWeek is null
            and t.status = app.waypoint.planning.TaskStatus.OPEN order by t.backlogMonth, t.id""")
    List<Task> findLeftoverBacklog(String month);

    @Query("select t from Task t where t.plannedWeek = :week and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.id")
    List<Task> findByWeek(String week);

    @Query("select t from Task t where t.plannedDate = :day and t.status <> app.waypoint.planning.TaskStatus.DROPPED order by t.id")
    List<Task> findByDay(LocalDate day);

    /** Open tasks left on days before this one. They stay there until you move them. */
    @Query("""
            select t from Task t where t.plannedDate < :day
            and t.status = app.waypoint.planning.TaskStatus.OPEN order by t.plannedDate, t.id""")
    List<Task> findUnfinishedBefore(LocalDate day);
}
