package app.waypoint.planning;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.MilestoneRef;
import app.waypoint.goals.MilestonesRemoved;
import app.waypoint.planning.MonthGoals.Row;
import app.waypoint.system.NotFoundException;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the coach for "Top 3 Goals This Month". A monthly goal is either the user's own
 * goal with its own steps, or a milestone of an annual goal, whose tasks are its steps (the same
 * tasks, never copies). Every step is an ordinary task in the month's backlog, so it can be planned
 * into a week and ticked off like any other task.
 */
@Service
@Transactional
class MonthGoalService {

    static final int MAX_TITLE = 200;

    /**
     * A monthly goal as the screen sees it. {@code annualGoalTitle} and {@code milestoneDone} are set only
     * for goals linked to a milestone; {@code done} and {@code total} count its steps.
     */
    record MonthGoalView(long id, int position, String title, Long milestoneId, Long annualGoalId, String annualGoalTitle,
            boolean milestoneDone, List<TaskView> steps, int done, int total) {
    }

    private final MonthGoals store;
    private final TaskRepository tasks;
    private final GoalsApi goals;
    private final Priorities priorities;

    MonthGoalService(MonthGoals store, TaskRepository tasks, GoalsApi goals, Priorities priorities) {
        this.store = store;
        this.tasks = tasks;
        this.goals = goals;
        this.priorities = priorities;
    }

    @Transactional(readOnly = true)
    List<MonthGoalView> forMonth(YearMonth month) {
        List<Row> rows = store.forMonth(month);
        Map<Long, MilestoneRef> milestones = goals.milestones(rows.stream()
                .map(Row::milestoneId).filter(id -> id != null).toList()).stream()
                .collect(Collectors.toMap(MilestoneRef::id, Function.identity()));
        List<MonthGoalView> out = new ArrayList<>();
        for (Row r : rows) {
            MilestoneRef m = r.milestoneId() == null ? null : milestones.get(r.milestoneId());
            if (r.milestoneId() != null && m == null) {
                continue; // the milestone was deleted; its link is cleaned up by the event below
            }
            List<TaskView> steps = steps(r).stream().map(TaskView::of).toList();
            int done = (int) steps.stream().filter(t -> t.status() == TaskStatus.DONE).count();
            out.add(new MonthGoalView(r.id(), out.size() + 1, m == null ? r.title() : m.title(), r.milestoneId(),
                    m == null ? null : m.goalId(), m == null ? null : m.goalTitle(), m != null && m.done(),
                    steps, done, steps.size()));
        }
        return out;
    }

    /** Adds the user's own goal ({@code title}) or links a milestone ({@code milestoneId}); at most three a month. */
    void add(YearMonth month, String title, Long milestoneId) {
        List<Row> existing = store.forMonth(month);
        if (existing.size() >= MonthGoals.LIMIT) {
            throw new IllegalArgumentException("A month can have at most " + MonthGoals.LIMIT + " goals");
        }
        if (milestoneId != null) {
            if (goals.milestones(List.of(milestoneId)).isEmpty()) {
                throw new NotFoundException("Milestone", milestoneId);
            }
            if (existing.stream().anyMatch(r -> milestoneId.equals(r.milestoneId()))) {
                throw new IllegalArgumentException("That milestone is already one of this month's goals");
            }
            store.insert(month, null, milestoneId, existing.size() + 1);
            // Its tasks that aren't in any month (for example after it was taken off a month) join this month's backlog
            for (Task t : tasks.findMilestoneSteps(milestoneId)) {
                if (t.getBacklogMonth() == null && t.getPlannedWeek() == null) {
                    t.setBacklogMonth(month.toString());
                }
            }
        } else {
            store.insert(month, cleanTitle(title), null, existing.size() + 1);
        }
    }

    /** Renames the user's own goal. A linked goal takes its name from the milestone, so it is renamed there. */
    YearMonth rename(long id, String title) {
        Row r = find(id);
        if (r.milestoneId() != null) {
            throw new IllegalArgumentException("Rename this goal on the Annual Goals page");
        }
        store.rename(id, cleanTitle(title));
        return YearMonth.parse(r.month());
    }

    /** Puts the month's goals in this order. */
    void reorder(YearMonth month, List<Long> ids) {
        List<Long> order = new ArrayList<>(new LinkedHashSet<>(ids == null ? List.of() : ids));
        List<Long> present = store.forMonth(month).stream().map(Row::id).toList();
        if (!order.containsAll(present) || !present.containsAll(order)) {
            throw new IllegalArgumentException("List every goal of the month once");
        }
        for (int i = 0; i < order.size(); i++) {
            store.setPosition(order.get(i), i + 1);
        }
    }

    /**
     * Takes a goal off its month. An own goal's steps stay in the backlog as ordinary tasks. For a linked goal,
     * every one of its tasks in this month (in the backlog, planned into a week or day, or done) leaves the month,
     * and off any top 5 or top 3. They stay under the milestone on the Annual Goals page; nothing is deleted.
     */
    YearMonth remove(long id) {
        Row r = find(id);
        if (r.milestoneId() != null) {
            for (Task t : tasks.findMilestoneSteps(r.milestoneId())) {
                if (r.month().equals(t.getBacklogMonth())) {
                    t.leaveMonth();
                    priorities.removeTaskFromWeeksOtherThan(t.getId(), null);
                    priorities.removeTaskFromDaysOtherThan(t.getId(), null);
                }
            }
        }
        tasks.detachFromMonthGoal(id);
        store.delete(id);
        List<Long> rest = store.forMonth(YearMonth.parse(r.month())).stream().map(Row::id).toList();
        for (int i = 0; i < rest.size(); i++) {
            store.setPosition(rest.get(i), i + 1);
        }
        return YearMonth.parse(r.month());
    }

    /** Adds a step at the end. It lands in the month's backlog (and under the milestone, for a linked goal). */
    YearMonth addStep(long id, String title, Long lifeAreaId) {
        Row r = find(id);
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Write what the step is");
        }
        int next = steps(r).size();
        Long area = lifeAreaId;
        if (r.milestoneId() != null && area == null) {
            area = goals.milestones(List.of(r.milestoneId())).stream().map(MilestoneRef::lifeAreaId).findFirst().orElse(null);
        }
        Task t = new Task(title, r.milestoneId(), area, r.month(), next);
        if (r.milestoneId() == null) {
            t.setMonthGoalId(id);
        }
        tasks.save(t);
        return YearMonth.parse(r.month());
    }

    /** Puts a goal's steps in this order. */
    YearMonth orderSteps(long id, List<Long> taskIds) {
        Row r = find(id);
        Map<Long, Task> byId = steps(r).stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        int i = 0;
        for (Long taskId : new LinkedHashSet<>(taskIds == null ? List.<Long>of() : taskIds)) {
            Task t = byId.get(taskId);
            if (t == null) {
                throw new IllegalArgumentException("Task " + taskId + " isn't a step of this goal");
            }
            t.setSortOrder(i++);
        }
        return YearMonth.parse(r.month());
    }

    /** Milestones removed on the Annual Goals page stop being monthly goals. */
    @EventListener
    void on(MilestonesRemoved event) {
        store.deleteLinkedTo(event.milestoneIds());
    }

    private List<Task> steps(Row r) {
        return r.milestoneId() == null ? tasks.findSteps(r.id()) : tasks.findMilestoneSteps(r.milestoneId());
    }

    private Row find(long id) {
        return store.find(id).orElseThrow(() -> new NotFoundException("Month goal", id));
    }

    private static String cleanTitle(String title) {
        String clean = title == null ? "" : title.strip().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            throw new IllegalArgumentException("Write the goal");
        }
        if (clean.length() > MAX_TITLE) {
            throw new IllegalArgumentException("Keep the goal to one line (" + MAX_TITLE + " characters at most)");
        }
        return clean;
    }
}
