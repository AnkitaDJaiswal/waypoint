package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the page builder. It gathers what the Month Planner, Month at a Glance, Week and Today pages
 * need (tasks, priorities, goals, ratings and notes) and packs each into one reply. It only <em>reads</em> and
 * never changes anything, which is why the whole class is read-only.
 */
@Service
@Transactional(readOnly = true)
class PlanningViewService {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final DayJournal journal;
    private final MonthJournal monthJournal;
    private final MonthGoalService monthGoals;
    private final Clock clock;

    PlanningViewService(TaskRepository tasks, Priorities priorities, DayJournal journal, MonthJournal monthJournal,
            MonthGoalService monthGoals, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.journal = journal;
        this.monthJournal = monthJournal;
        this.monthGoals = monthGoals;
        this.clock = clock;
    }

    /**
     * The Month Planner page: a month's tasks and weeks, its Top 3 Goals, its rating and note, and unfinished
     * top 3 tasks from earlier months, plus each week's Top 5 priorities.
     */
    MonthPlanView monthPlan(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        // A month that is already over has nothing to decide about, so it shows no unfinished list.
        boolean pastMonth = month.isBefore(YearMonth.from(today()));
        List<TaskView> unfinished = pastMonth ? List.of()
                : TaskView.all(tasks.findUnfinishedPrioritiesBefore(month.atDay(1).toString()));
        List<String> weeks = Calendar.weeksOfMonth(month);
        // Each week's Top 5, keeping only tasks that are still in that week
        Map<String, List<Long>> weekTopFive = new LinkedHashMap<>();
        weeks.forEach(w -> weekTopFive.put(w, stillPresent(priorities.forWeek(w), tasks.findByWeek(w))));
        return new MonthPlanView(month.toString(), weeks.stream().map(WeekRef::of).toList(),
                TaskView.all(tasks.findMonthTasks(month.toString())), unfinished,
                monthJournal.ratingFor(month), monthJournal.noteFor(month), monthGoals.forMonth(month), weekTopFive);
    }

    /** Month at a Glance: every task planned into one of the month's weeks. */
    CalendarView calendar(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        List<String> weeks = Calendar.weeksOfMonth(month);
        List<TaskView> all = weeks.stream().flatMap(w -> tasks.findByWeek(w).stream()).map(TaskView::of).toList();
        return new CalendarView(month.toString(), weeks.stream().map(WeekRef::of).toList(), all);
    }

    /** The Week page: the week's tasks, its top 5, and unfinished top 3 tasks from earlier days. */
    WeekView week(String weekText) {
        String week = Calendar.validWeek(weekText);
        WeekRef ref = WeekRef.of(week);
        List<Task> inWeek = tasks.findByWeek(week);
        LocalDate today = today();
        // A week that is already over has nothing to decide about, so it shows no unfinished list.
        boolean over = ref.end().isBefore(today);
        List<TaskView> unfinished = over ? List.of()
                : TaskView.all(tasks.findUnfinishedPrioritiesBefore(today.toString()));
        // Other tasks not finished by the end of their own week: still pending, until you move or finish them.
        String thisMonday = Calendar.mondayOf(Calendar.weekOf(today)).toString();
        List<TaskView> pending = over ? List.of()
                : TaskView.all(tasks.findUnfinishedOtherTasks("0000-01-01", thisMonday));
        return new WeekView(ref, Calendar.monthOfWeek(week).toString(), TaskView.all(inWeek),
                stillPresent(priorities.forWeek(week), inWeek), unfinished, pending);
    }

    /** The Today page (or any other day): its tasks, its top 3, the week's top 5, the rating and the note. */
    DayView day(LocalDate date) {
        String week = Calendar.weekOf(date);
        List<Task> onDay = tasks.findByDay(date);
        List<Task> inWeek = tasks.findByWeek(week);
        Map<Long, Task> weekById = inWeek.stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        List<TaskView> weekTop = stillPresent(priorities.forWeek(week), inWeek).stream()
                .map(weekById::get).map(TaskView::of).toList();
        // Earlier days of this same week only: a task left from an earlier week shows as pending in the week view.
        List<TaskView> carryForward = TaskView.all(
                tasks.findUnfinishedOtherTasks(Calendar.mondayOf(week).toString(), date.toString()));
        return new DayView(date, week, date.equals(today()), TaskView.all(onDay),
                stillPresent(priorities.forDay(date), onDay), weekTop, journal.ratingFor(date), journal.noteFor(date),
                carryForward);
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
