package app.waypoint.braindump;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface BrainDumpRepository extends JpaRepository<BrainDumpEntry, Long> {

    /** Newest first. Within one minute the id decides, without its sign: entries made on the iPhone count -1, -2, … */
    @Query("select e from BrainDumpEntry e where e.status in :statuses order by e.createdAt desc, abs(e.id) desc")
    List<BrainDumpEntry> newestFirst(Collection<EntryStatus> statuses);

    long countByStatus(EntryStatus status);

    /** Entries written on one day: created_at is an ISO local date-time, so the day is its prefix. */
    @Query("select e from BrainDumpEntry e where e.createdAt like concat(:prefix, '%') order by e.createdAt, abs(e.id)")
    List<BrainDumpEntry> writtenOn(String prefix);
}
