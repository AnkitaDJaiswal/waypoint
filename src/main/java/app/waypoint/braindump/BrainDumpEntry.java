package app.waypoint.braindump;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "brain_dump_entry")
class BrainDumpEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String text;
    /** ISO local date-time text, e.g. 2027-01-05T08:12. */
    private String createdAt;
    @Enumerated(EnumType.STRING)
    private EntryStatus status = EntryStatus.NEW;
    private Long taskId;
    private Long goalId;
    private LocalDate resolvedOn;

    protected BrainDumpEntry() {
    }

    BrainDumpEntry(String text, String createdAt) {
        this.text = text.strip();
        this.createdAt = createdAt;
    }

    void resolve(EntryStatus status, Long taskId, Long goalId, LocalDate on) {
        this.status = status;
        this.taskId = taskId;
        this.goalId = goalId;
        this.resolvedOn = status == EntryStatus.NEW ? null : on;
    }

    void edit(String text) { this.text = text.strip(); }

    Long getId() { return id; }
    String getText() { return text; }
    String getCreatedAt() { return createdAt; }
    EntryStatus getStatus() { return status; }
    Long getTaskId() { return taskId; }
    Long getGoalId() { return goalId; }
    LocalDate getResolvedOn() { return resolvedOn; }
}
