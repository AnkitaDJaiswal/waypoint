package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * In plain words: builds the Week Planning tab for one week: the Week Top 5, the numbered Other Important Tasks,
 * the seven days (with the "All Tasks", "Week Top 5" and "Day's Top 3" choices already worked out), the "no day
 * yet" count and the list behind "Pick From Backlog". One job, so {@link PlanningViewService} stays a simple
 * "gather and pack" class (single responsibility principle).
 */
@Component
class WeekPlans {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final WeekBoxes weekBoxes;
    private final WeekCarries carries;
    private final Clock clock;

    WeekPlans(TaskRepository tasks, Priorities priorities, WeekBoxes weekBoxes, WeekCarries carries, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.weekBoxes = weekBoxes;
        this.carries = carries;
        this.clock = clock;
    }

    /**
     * @param week               the week, such as "2026-W51"
     * @param unfinishedTopThree Top 3 tasks of earlier days not finished (from the Week view)
     * @param pending            other tasks not finished in their own week (from the Week view)
     */
    WeekPlanView build(String week, List<TaskView> unfinishedTopThree, List<TaskView> pending) {
        LocalDate today = LocalDate.now(clock);
        String thisWeek = Calendar.weekOf(today);
        String month = Calendar.monthOfWeek(week).toString();
        List<Task> inWeek = tasks.findByWeek(week);
        Map<Long, Task> byId = inWeek.stream().collect(Collectors.toMap(Task::getId, Function.identity()));

        // The Top 5, keeping only tasks that are still in the week
        List<Long> topIds = priorities.forWeek(week).stream().filter(byId::containsKey).toList();
        WeekBox box = weekBoxes.build(week, topIds, carries.fromWeeks(List.of(week)), thisWeek);
        List<TaskView> topFive = topIds.stream().map(byId::get).map(TaskView::of).toList();
        List<NumberedTask> others = numberedInOrder(box.others().stream().map(byId::get).toList());

        List<WeekPlanView.Day> days = new ArrayList<>();
        Set<Long> top = Set.copyOf(topIds);
        for (LocalDate d = Calendar.mondayOf(week), end = d.plusDays(6); !d.isAfter(end); d = d.plusDays(1)) {
            LocalDate day = d;
            List<Task> onDay = inWeek.stream().filter(t -> day.equals(t.getPlannedDate())).toList();
            days.add(new WeekPlanView.Day(day, day.equals(today), TaskView.all(onDay),
                    TaskView.all(onDay.stream().filter(t -> top.contains(t.getId())).toList()),
                    dayTopThree(day)));
        }
        int noDay = (int) inWeek.stream()
                .filter(t -> t.getPlannedDate() == null && t.getStatus().isActive()).count();

        List<TaskView> notFinished = week.equals(thisWeek)
                ? TaskView.all(tasks.findNotFinishedInEarlierWeeks(month, thisWeek)) : List.of();
        return new WeekPlanView(box, month, topFive, others, days, noDay, pickable(month), notFinished,
                unfinishedTopThree, pending);
    }

    /**
     * What "Pick From Backlog" offers: the month's list tasks that are in no week yet and still need work (to do or
     * in progress), each with its number on the Backlog Tasks List.
     */
    private List<NumberedTask> pickable(String month) {
        List<Task> list = tasks.findMonthList(month);
        List<NumberedTask> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            Task t = list.get(i);
            if (t.getPlannedWeek() == null && t.getStatus().isActive()) {
                out.add(new NumberedTask(i + 1, TaskView.of(t)));
            }
        }
        return out;
    }

    /** The day's Top 3 as chosen on the Today page, in its own order. */
    private List<TaskView> dayTopThree(LocalDate day) {
        Map<Long, Task> onDay = tasks.findByDay(day).stream()
                .collect(Collectors.toMap(Task::getId, Function.identity()));
        return priorities.forDay(day).stream().filter(onDay::containsKey).map(onDay::get).map(TaskView::of).toList();
    }

    private static List<NumberedTask> numberedInOrder(List<Task> list) {
        List<NumberedTask> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            out.add(new NumberedTask(i + 1, TaskView.of(list.get(i))));
        }
        return out;
    }
}
