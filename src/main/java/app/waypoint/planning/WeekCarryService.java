package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the start-of-week helper. When a new week begins, last week's unfinished tasks wait in a red
 * box. This class carries out the owner's choice for all of them at once, and writes the choice down
 * ({@link WeekCarries}) so the old week can still show where they went. It runs only when a button is pressed;
 * tasks never move by themselves.
 *
 * <p>Design: each choice is its own small strategy ({@link Action#apply}), like {@link TaskMove}. A third choice
 * later ("move all to Today", say) would be one new entry, with nothing else changing (open/closed principle).
 */
@Service
@Transactional
class WeekCarryService {

    /** The buttons in the red box. Each one knows how to handle one unfinished task. */
    enum Action {
        /** "→ Carry to This Week": the task joins this week; a Top 5 task stays Top 5 while there is room. */
        CARRY {
            @Override
            String apply(Task task, String week, Context c) {
                boolean wasTop = c.priorities.forWeek(task.getPlannedWeek()).contains(task.getId());
                c.moves.toWeek(task.getId(), week);
                if (wasTop && c.topFive.size() < Priorities.WEEK_LIMIT) {
                    c.topFive.add(task.getId());
                }
                return week;
            }
        },
        /** "Leave in Backlog": the task leaves its week and waits on the month's Backlog Tasks List. */
        LEAVE {
            @Override
            String apply(Task task, String week, Context c) {
                c.moves.toMonth(task.getId(), Calendar.monthOfWeek(week).toString());
                return null;
            }
        };

        /** Handles one task and returns the week it went to, or null when it stayed on the list. */
        abstract String apply(Task task, String week, Context c);
    }

    /** What a strategy may use: the mover, the priority lists, and this week's Top 5 as it grows. */
    record Context(TaskMoveService moves, Priorities priorities, List<Long> topFive) {
    }

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final TaskMoveService moves;
    private final WeekCarries carries;
    private final Clock clock;

    WeekCarryService(TaskRepository tasks, Priorities priorities, TaskMoveService moves, WeekCarries carries,
            Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.moves = moves;
        this.carries = carries;
        this.clock = clock;
    }

    /** Applies the choice to every task of this week's month still open in an earlier week. */
    void decide(String weekText, Action action) {
        decide(weekText, action, null);
    }

    /**
     * Applies the choice to one task of the red list (its own "→ Carry to This Week" or "Leave in Backlog"
     * button), or to all of them when {@code onlyTaskId} is null. A task that is not on the list is refused.
     */
    void decide(String weekText, Action action, Long onlyTaskId) {
        if (action == null) {
            throw new IllegalArgumentException("Choose CARRY or LEAVE");
        }
        String week = Calendar.validWeek(weekText);
        String month = Calendar.monthOfWeek(week).toString();
        LocalDate today = LocalDate.now(clock);
        Context context = new Context(moves, priorities, new ArrayList<>(priorities.forWeek(week)));
        List<Task> waiting = tasks.findNotFinishedInEarlierWeeks(month, week);
        if (onlyTaskId != null) {
            waiting = waiting.stream().filter(t -> t.getId().equals(onlyTaskId)).toList();
            if (waiting.isEmpty()) {
                throw new IllegalArgumentException("That task is not waiting in the not-finished list");
            }
        }
        for (Task task : waiting) {
            String from = task.getPlannedWeek();
            String to = action.apply(task, week, context);
            carries.record(task.getId(), from, to, today);
        }
        priorities.setWeek(week, context.topFive());
    }
}
