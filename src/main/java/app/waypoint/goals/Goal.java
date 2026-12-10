package app.waypoint.goals;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** A yearly SMART goal with an optional number target, such as "Run 500 km in 2027". */
@Entity
@Table(name = "goal")
class Goal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long lifeAreaId;
    private int year;
    private String title;
    private String description;
    private String metricUnit;
    private double startValue;
    private Double targetValue;
    private LocalDate deadline;
    @Enumerated(EnumType.STRING)
    private GoalStatus status = GoalStatus.ACTIVE;
    private LocalDate statusDate;
    private String abandonReason;
    private int sortOrder;

    protected Goal() {
    }

    Goal(GoalDetails details) {
        update(details);
    }

    void update(GoalDetails d) {
        this.lifeAreaId = d.lifeAreaId();
        this.year = d.year();
        this.title = d.title().strip();
        this.description = blankToNull(d.description());
        this.metricUnit = blankToNull(d.metricUnit());
        this.startValue = d.startValue() == null ? 0 : d.startValue();
        this.targetValue = d.targetValue();
        this.deadline = d.deadline();
    }

    void complete(LocalDate on) {
        status = GoalStatus.DONE;
        statusDate = on;
        abandonReason = null;
    }

    void abandon(LocalDate on, String reason) {
        status = GoalStatus.ABANDONED;
        statusDate = on;
        abandonReason = reason.strip();
    }

    void reopen() {
        status = GoalStatus.ACTIVE;
        statusDate = null;
        abandonReason = null;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    Long getId() { return id; }
    Long getLifeAreaId() { return lifeAreaId; }
    int getYear() { return year; }
    String getTitle() { return title; }
    String getDescription() { return description; }
    String getMetricUnit() { return metricUnit; }
    double getStartValue() { return startValue; }
    Double getTargetValue() { return targetValue; }
    LocalDate getDeadline() { return deadline; }
    GoalStatus getStatus() { return status; }
    LocalDate getStatusDate() { return statusDate; }
    String getAbandonReason() { return abandonReason; }
    int getSortOrder() { return sortOrder; }
}
