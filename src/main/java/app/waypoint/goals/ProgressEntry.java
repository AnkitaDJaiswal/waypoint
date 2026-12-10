package app.waypoint.goals;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** One logged measurement for a goal. Kept forever so trends can be charted. */
@Entity
@Table(name = "goal_progress_entry")
class ProgressEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long goalId;
    private LocalDate entryDate;
    @Enumerated(EnumType.STRING)
    private ProgressKind kind;
    private double amount;
    private String note;

    protected ProgressEntry() {
    }

    ProgressEntry(Long goalId, LocalDate entryDate, ProgressKind kind, double amount, String note) {
        this.goalId = goalId;
        this.entryDate = entryDate;
        this.kind = kind;
        this.amount = amount;
        this.note = note == null || note.isBlank() ? null : note.strip();
    }

    Long getId() { return id; }
    Long getGoalId() { return goalId; }
    LocalDate getEntryDate() { return entryDate; }
    ProgressKind getKind() { return kind; }
    double getAmount() { return amount; }
    String getNote() { return note; }
}
