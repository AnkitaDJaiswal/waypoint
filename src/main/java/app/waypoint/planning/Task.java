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
 * In plain words: one task, a small step to do. It may hang under a goal's milestone or stand alone.
 *
 * <p>This class is one row of the {@code task} table. Besides its title, notes and status, a task
 * carries three "where is it" labels, each more specific than the one before: the backlog month ("2027-01"),
 * the planned week ("2027-W03") and the planned day. The move methods below keep those three in step, so the
 * rule "a task on 19 January is also in that week and that month" lives in exactly one place.
 *
 * <p>Fields are private and change only through these methods (encapsulation), so no other class can put a
 * task into an impossible state, such as a day outside its week.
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
    /** The ISO week this task is planned into, such as 2027-W03. */
    private String plannedWeek;
    private LocalDate plannedDate;
    private LocalDate doneDate;
    private int sortOrder;
    /** Order within its day (Today page); new arrivals go to the end. */
    private int dayOrder = END;
    /** The user's own monthly goal this task is a step of; null for other tasks. */
    private Long monthGoalId;

    /** The "last place" position for a task new to a day, so it shows at the bottom until you drag it. */
    static final int END = 1_000_000;

    /** Needed by the database library (JPA) to load a task; not used by our code. */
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
    /** The task's tag: a life area, or null for no tag. */
    void setLifeAreaId(Long lifeAreaId) { this.lifeAreaId = lifeAreaId; }
    void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    void setMonthGoalId(Long monthGoalId) { this.monthGoalId = monthGoalId; }

    /** Plan into a week, keeping the day only if it falls in that week. */
    void planForWeek(String week) {
        this.plannedWeek = week;
        if (plannedDate != null && !Calendar.weekOf(plannedDate).equals(week)) {
            this.plannedDate = null;
        }
        this.backlogMonth = Calendar.monthOfWeek(week).toString();
    }

    /** Plan onto a day; the week and backlog month follow the day. */
    void planForDay(LocalDate day) {
        if (!day.equals(this.plannedDate)) this.dayOrder = END;
        this.plannedDate = day;
        this.plannedWeek = Calendar.weekOf(day);
        this.backlogMonth = Calendar.monthOfWeek(plannedWeek).toString();
    }

    /** Take the task off its day but leave it in its week. */
    void unplanDay() {
        this.plannedDate = null;
    }

    /** Back to the month backlog. A task from an earlier month moves to the current month. */
    void backToBacklog(String currentMonth) {
        this.plannedWeek = null;
        this.plannedDate = null;
        if (backlogMonth == null || backlogMonth.compareTo(currentMonth) < 0) {
            this.backlogMonth = currentMonth;
        }
    }

    /** Leaves its month entirely: no month, no week, no day. Used only when the user takes a linked goal off a month. */
    void leaveMonth() {
        this.backlogMonth = null;
        this.plannedWeek = null;
        this.plannedDate = null;
    }

    /** Changes the status. Marking it DONE records today as the day it was finished; any other status clears that. */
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
    String getPlannedWeek() { return plannedWeek; }
    LocalDate getPlannedDate() { return plannedDate; }
    LocalDate getDoneDate() { return doneDate; }
    int getSortOrder() { return sortOrder; }
    Long getMonthGoalId() { return monthGoalId; }

    int getDayOrder() { return dayOrder; }

    /** Its position on the Today page, as dragged. */
    void setDayOrder(int dayOrder) { this.dayOrder = dayOrder; }
}
