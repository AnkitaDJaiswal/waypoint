package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds the data for the three planning pages: Backlog (a month), Week and Today (a day).
 *
 * <p>In plain words: this class only <em>reads</em>. It gathers the tasks, priorities, rating and note a page
 * needs and packs them into one reply. It never changes anything, which is why the whole class is read-only.
 */
@Service
@Transactional(readOnly = true)
class PlanningViewService {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final DayJournal journal;
    private final Clock clock;

    PlanningViewService(TaskRepository tasks, Priorities priorities, DayJournal journal, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.journal = journal;
        this.clock = clock;
    }

    /** The Backlog page: a month's tasks, its weeks, and leftovers from earlier months. */
    BacklogView backlog(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        return new BacklogView(month.toString(),
                Calendar.weeksOfMonth(month).stream().map(WeekRef::of).toList(),
                TaskView.all(tasks.findBacklog(month.toString())),
                TaskView.all(tasks.findLeftoverBacklog(month.toString())));
    }

    /** The Week page: the week's tasks, its top 5, and unfinished top 3 tasks from earlier days. */
    WeekView week(String weekText) {
        String week = Calendar.validWeek(weekText);
        WeekRef ref = WeekRef.of(week);
        List<Task> inWeek = tasks.findByWeek(week);
        LocalDate today = today();
        // A week that is already over has nothing to decide about, so it shows no unfinished list.
        List<TaskView> unfinished = ref.end().isBefore(today) ? List.of()
                : TaskView.all(tasks.findUnfinishedPrioritiesBefore(today.toString()));
        return new WeekView(ref, Calendar.monthOfWeek(week).toString(), TaskView.all(inWeek),
                stillPresent(priorities.forWeek(week), inWeek), unfinished);
    }

    /** The Today page (or any other day): its tasks, its top 3, the week's top 5, the rating and the note. */
    DayView day(LocalDate date) {
        String week = Calendar.weekOf(date);
        List<Task> onDay = tasks.findByDay(date);
        List<Task> inWeek = tasks.findByWeek(week);
        Map<Long, Task> weekById = inWeek.stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        List<TaskView> weekTop = stillPresent(priorities.forWeek(week), inWeek).stream()
                .map(weekById::get).map(TaskView::of).toList();
        return new DayView(date, week, date.equals(today()), TaskView.all(onDay),
                stillPresent(priorities.forDay(date), onDay), weekTop, journal.ratingFor(date), journal.noteFor(date));
    }

    /**
     * Keeps only the priority ids whose task is still in the list. A task that was dropped (or moved away
     * in a way that skipped the clean-up) silently leaves its priority list instead of showing as a blank.
     */
    private static List<Long> stillPresent(List<Long> priorityIds, List<Task> present) {
        Set<Long> presentIds = present.stream().map(Task::getId).collect(Collectors.toSet());
        return priorityIds.stream().filter(presentIds::contains).toList();
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
