package app.waypoint.goals;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface MilestoneRepository extends JpaRepository<Milestone, Long> {

    List<Milestone> findByGoalIdOrderBySortOrderAscIdAsc(Long goalId);

    List<Milestone> findByGoalIdIn(Collection<Long> goalIds);
}
