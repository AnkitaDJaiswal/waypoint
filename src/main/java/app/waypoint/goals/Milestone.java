package app.waypoint.goals;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** A checkpoint on the way to a goal. All milestones done means the goal can be marked done. */
@Entity
@Table(name = "milestone")
class Milestone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long goalId;
    private String title;
    private LocalDate targetDate;
    private int sortOrder;
    private boolean done;
    private LocalDate doneDate;
    private Double targetValue;

    protected Milestone() {
    }

    Milestone(Long goalId, String title, LocalDate targetDate, int sortOrder) {
        this.goalId = goalId;
        this.sortOrder = sortOrder;
        update(title, targetDate);
    }

    void update(String title, LocalDate targetDate) {
        this.title = title.strip();
        this.targetDate = targetDate;
    }

    /** The number to reach by the target date, counted from the start of the year; null = ticked by hand. */
    void setTargetValue(Double targetValue) { this.targetValue = targetValue; }

    void markDone(boolean done, LocalDate on) {
        this.done = done;
        this.doneDate = done ? on : null;
    }

    void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }

    Long getId() { return id; }
    Long getGoalId() { return goalId; }
    String getTitle() { return title; }
    LocalDate getTargetDate() { return targetDate; }
    int getSortOrder() { return sortOrder; }
    boolean isDone() { return done; }
    LocalDate getDoneDate() { return doneDate; }
    Double getTargetValue() { return targetValue; }
}
