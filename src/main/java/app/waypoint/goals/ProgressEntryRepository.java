package app.waypoint.goals;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface ProgressEntryRepository extends JpaRepository<ProgressEntry, Long> {

    List<ProgressEntry> findByGoalIdOrderByEntryDateAscIdAsc(Long goalId);

    List<ProgressEntry> findByGoalIdInOrderByEntryDateAscIdAsc(Collection<Long> goalIds);
}
