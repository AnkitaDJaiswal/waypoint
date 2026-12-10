package app.waypoint.planning;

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
}
