package app.waypoint.braindump;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface BrainDumpRepository extends JpaRepository<BrainDumpEntry, Long> {

    List<BrainDumpEntry> findByStatusInOrderByCreatedAtDescIdDesc(Collection<EntryStatus> statuses);

    long countByStatus(EntryStatus status);

    /** Entries written on one day: created_at is an ISO local date-time, so the day is its prefix. */
    List<BrainDumpEntry> findByCreatedAtStartingWithOrderByCreatedAtAscIdAsc(String prefix);
}
