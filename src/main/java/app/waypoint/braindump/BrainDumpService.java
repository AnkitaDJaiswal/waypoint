package app.waypoint.braindump;

import app.waypoint.planning.PlanningApi;
import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class BrainDumpService {

    private final BrainDumpRepository entries;
    private final PlanningApi planning;
    private final Clock clock;

    BrainDumpService(BrainDumpRepository entries, PlanningApi planning, Clock clock) {
        this.entries = entries;
        this.planning = planning;
        this.clock = clock;
    }

    record EntryView(Long id, String text, String createdAt, EntryStatus status, Long taskId, Long goalId, LocalDate resolvedOn) {
        static EntryView of(BrainDumpEntry e) {
            return new EntryView(e.getId(), e.getText(), e.getCreatedAt(), e.getStatus(), e.getTaskId(), e.getGoalId(), e.getResolvedOn());
        }
    }

    @Transactional(readOnly = true)
    List<EntryView> list(String view) {
        Set<EntryStatus> statuses = switch (view == null ? "inbox" : view) {
            case "inbox" -> Set.of(EntryStatus.NEW);
            case "notes" -> Set.of(EntryStatus.NOTE);
            case "done" -> Set.of(EntryStatus.TASK, EntryStatus.GOAL, EntryStatus.DISMISSED);
            default -> throw new IllegalArgumentException("View must be inbox, notes or done");
        };
        return entries.findByStatusInOrderByCreatedAtDescIdDesc(statuses).stream().map(EntryView::of).toList();
    }

    /** Everything written on that day, whatever happened to it since, oldest first. */
    @Transactional(readOnly = true)
    List<EntryView> writtenOn(LocalDate day) {
        return entries.findByCreatedAtStartingWithOrderByCreatedAtAscIdAsc(day + "T").stream().map(EntryView::of).toList();
    }

    @Transactional(readOnly = true)
    long inboxCount() {
        return entries.countByStatus(EntryStatus.NEW);
    }

    EntryView capture(String text) {
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Write something first");
        }
        String now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MINUTES).toString();
        return EntryView.of(entries.save(new BrainDumpEntry(text, now)));
    }

    EntryView edit(long id, String text) {
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Write something first");
        }
        BrainDumpEntry e = find(id);
        e.edit(text);
        return EntryView.of(e);
    }

    EntryView toTask(long id, String title, Long lifeAreaId, String backlogMonth, LocalDate plannedDate) {
        BrainDumpEntry e = find(id);
        String taskTitle = title == null || title.isBlank() ? e.getText() : title;
        long taskId = planning.createTask(taskTitle, lifeAreaId, backlogMonth, plannedDate);
        e.resolve(EntryStatus.TASK, taskId, null, today());
        return EntryView.of(e);
    }

    EntryView linkGoal(long id, long goalId) {
        BrainDumpEntry e = find(id);
        e.resolve(EntryStatus.GOAL, null, goalId, today());
        return EntryView.of(e);
    }

    EntryView setStatus(long id, EntryStatus status) {
        BrainDumpEntry e = find(id);
        e.resolve(status, null, null, today());
        return EntryView.of(e);
    }

    void delete(long id) {
        entries.delete(find(id));
    }

    private BrainDumpEntry find(long id) {
        return entries.findById(id).orElseThrow(() -> new NotFoundException("Brain dump entry", id));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
