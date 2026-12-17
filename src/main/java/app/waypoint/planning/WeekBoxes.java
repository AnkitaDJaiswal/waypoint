package app.waypoint.planning;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * In plain words: builds the week box for each week of a month: which tasks are Top 5, which are Other Important
 * Tasks, how many are done, and where its unfinished tasks went. One job, so {@link PlanningViewService} stays a
 * simple "gather and pack" class (single responsibility principle).
 */
@Component
class WeekBoxes {

    private final TaskRepository tasks;

    WeekBoxes(TaskRepository tasks) {
        this.tasks = tasks;
    }

    /**
     * @param week     the week to build
     * @param topFive  its Top 5 ids (already cleaned of tasks that left the week)
     * @param carries  every carry decision about the month's weeks
     * @param thisWeek the week that holds today
     */
    WeekBox build(String week, List<Long> topFive, List<WeekCarries.Carry> carries, String thisWeek) {
        List<Task> inWeek = tasks.findByWeek(week);
        Set<Long> present = inWeek.stream().map(Task::getId).collect(Collectors.toSet());
        List<Long> others = inWeek.stream().map(Task::getId).filter(id -> !topFive.contains(id)).toList();
        int done = (int) inWeek.stream().filter(t -> t.getStatus() == TaskStatus.DONE).count();
        // Only the latest decision per task counts, and only if the task has really left this week
        Map<Long, WeekCarries.Carry> latest = new LinkedHashMap<>();
        carries.stream().filter(c -> c.fromWeek().equals(week)).forEach(c -> latest.put(c.taskId(), c));
        List<WeekBox.CarriedAway> away = latest.values().stream()
                .filter(c -> !present.contains(c.taskId()))
                .flatMap(c -> tasks.findById(c.taskId()).stream().map(t -> new WeekBox.CarriedAway(TaskView.of(t), c.toWeek())))
                .toList();
        WeekRef ref = WeekRef.of(week);
        String nextWeek = Calendar.weekOf(Calendar.mondayOf(thisWeek).plusDays(7));
        return new WeekBox(week, ref.start(), ref.end(), WeekBox.When.of(week, thisWeek, nextWeek), topFive, others,
                done, inWeek.size(), away);
    }
}
