package app.waypoint.braindump;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface BrainDumpRepository extends JpaRepository<BrainDumpEntry, Long> {

    List<BrainDumpEntry> findByStatusInOrderByCreatedAtDescIdDesc(Collection<EntryStatus> statuses);

    long countByStatus(EntryStatus status);
}
