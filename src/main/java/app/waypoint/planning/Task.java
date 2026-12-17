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
    /** The month this task belongs to (its place on the Month Planner), as YYYY-MM. */
    private String planMonth;
    /** The ISO week this task is planned into, such as 2027-W03. */
    private String plannedWeek;
    private LocalDate plannedDate;
    private LocalDate doneDate;
    private int sortOrder;
    /** Order within its day (Today page); new arrivals go to the end. */
    private int dayOrder = END;
    /** The user's own monthly goal this task is a step of; null for other tasks. */
    private Long monthGoalId;
    /** A planned task, or a day-to-day activity that lives only on its day (see {@link TaskKind}). */
    @Enumerated(EnumType.STRING)
    private TaskKind kind = TaskKind.TASK;
    /** Its line number on its month's Backlog Tasks List: tasks are listed by this, smallest first. */
    private int listOrder;

    /** The "last place" position for a task new to a day, so it shows at the bottom until you drag it. */
    static final int END = 1_000_000;

    /** Needed by the database library (JPA) to load a task; not used by our code. */
    protected Task() {
    }

    Task(String title, Long milestoneId, Long lifeAreaId, String planMonth, int sortOrder) {
        this.title = title.strip();
        this.milestoneId = milestoneId;
        this.lifeAreaId = lifeAreaId;
        this.planMonth = planMonth;
        this.sortOrder = sortOrder;
    }

    void rename(String title) { this.title = title.strip(); }
    void setNotes(String notes) { this.notes = notes == null || notes.isBlank() ? null : notes.strip(); }
    void setPlanMonth(String month) { this.planMonth = month; }
    /** The task's tag: a life area, or null for no tag. */
    void setLifeAreaId(Long lifeAreaId) { this.lifeAreaId = lifeAreaId; }
    void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    void setMonthGoalId(Long monthGoalId) { this.monthGoalId = monthGoalId; }
    /** Puts the task at this place on its month's list (the caller passes "the next free number"). */
    void setListOrder(int listOrder) { this.listOrder = listOrder; }

    /**
     * Makes this a day-to-day activity or a planned task again. An activity must sit on a day, and a goal's step
     * stays a task, so both of those are refused.
     */
    void setKind(TaskKind kind) {
        if (kind == TaskKind.ACTIVITY && plannedDate == null) {
            throw new IllegalArgumentException("Only a task planned on a day can become a day-to-day activity");
        }
        if (kind == TaskKind.ACTIVITY && (milestoneId != null || monthGoalId != null)) {
            throw new IllegalArgumentException("A goal's task can't become a day-to-day activity");
        }
        this.kind = kind;
    }

    boolean isActivity() { return kind == TaskKind.ACTIVITY; }

    /** Plan into a week, keeping the day only if it falls in that week. */
    void planForWeek(String week) {
        requireTask("go into a week");
        this.plannedWeek = week;
        if (plannedDate != null && !Calendar.weekOf(plannedDate).equals(week)) {
            this.plannedDate = null;
        }
        this.planMonth = Calendar.monthOfWeek(week).toString();
    }

    /** Plan onto a day; the week and plan month follow the day. */
    void planForDay(LocalDate day) {
        if (!day.equals(this.plannedDate)) this.dayOrder = END;
        this.plannedDate = day;
        this.plannedWeek = Calendar.weekOf(day);
        this.planMonth = Calendar.monthOfWeek(plannedWeek).toString();
    }

    /** Take the task off its day but leave it in its week. */
    void unplanDay() {
        requireTask("leave its day");
        this.plannedDate = null;
    }

    /**
     * Back to the month backlog. A task from an earlier month moves to the current month.
     *
     * @return true when the task changed month (so it joins the end of the new month's list)
     */
    boolean backToBacklog(String currentMonth) {
        requireTask("go to the month list");
        this.plannedWeek = null;
        this.plannedDate = null;
        if (planMonth == null || planMonth.compareTo(currentMonth) < 0) {
            this.planMonth = currentMonth;
            return true;
        }
        return false;
    }

    /** Leaves its month entirely: no month, no week, no day. Used only when the user takes a linked goal off a month. */
    void leaveMonth() {
        this.planMonth = null;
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
    String getPlanMonth() { return planMonth; }
    String getPlannedWeek() { return plannedWeek; }
    LocalDate getPlannedDate() { return plannedDate; }
    LocalDate getDoneDate() { return doneDate; }
    int getSortOrder() { return sortOrder; }
    Long getMonthGoalId() { return monthGoalId; }
    int getListOrder() { return listOrder; }
    TaskKind getKind() { return kind; }

    int getDayOrder() { return dayOrder; }

    /** Its position on the Today page, as dragged. */
    void setDayOrder(int dayOrder) { this.dayOrder = dayOrder; }

    /** Activities only ever move from day to day; this stops any other move with a clear message. */
    private void requireTask(String move) {
        if (isActivity()) {
            throw new IllegalArgumentException("A day-to-day activity stays on a day, so it can't " + move);
        }
    }
}
