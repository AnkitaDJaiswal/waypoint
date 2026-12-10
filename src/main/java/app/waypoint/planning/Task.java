package app.waypoint.planning;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/**
 * A small step to do. It may hang under a milestone (goal work) or stand alone.
 * Later phases plan it into a month backlog, a week and a day.
 */
@Entity
@Table(name = "task")
class Task {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private String notes;
    @Enumerated(EnumType.STRING)
    private TaskStatus status = TaskStatus.OPEN;
    private Long milestoneId;
    private Long lifeAreaId;
    /** The month whose backlog holds this task, as YYYY-MM. */
    private String backlogMonth;
    private LocalDate plannedDate;
    private LocalDate doneDate;
    private int sortOrder;

    protected Task() {
    }

    Task(String title, Long milestoneId, Long lifeAreaId, String backlogMonth, int sortOrder) {
        this.title = title.strip();
        this.milestoneId = milestoneId;
        this.lifeAreaId = lifeAreaId;
        this.backlogMonth = backlogMonth;
        this.sortOrder = sortOrder;
    }

    void rename(String title) { this.title = title.strip(); }
    void setNotes(String notes) { this.notes = notes == null || notes.isBlank() ? null : notes.strip(); }
    void setBacklogMonth(String month) { this.backlogMonth = month; }

    void setStatus(TaskStatus status, LocalDate today) {
        this.status = status;
        this.doneDate = status == TaskStatus.DONE ? today : null;
    }

    Long getId() { return id; }
    String getTitle() { return title; }
    String getNotes() { return notes; }
    TaskStatus getStatus() { return status; }
    Long getMilestoneId() { return milestoneId; }
    Long getLifeAreaId() { return lifeAreaId; }
    String getBacklogMonth() { return backlogMonth; }
    LocalDate getPlannedDate() { return plannedDate; }
    LocalDate getDoneDate() { return doneDate; }
    int getSortOrder() { return sortOrder; }
}
