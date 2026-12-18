package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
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
    private final WeekCarries carries;
    private final WeekBoxes weekBoxes;
    private final WeekPlans weekPlans;
    private final Clock clock;

    PlanningViewService(TaskRepository tasks, Priorities priorities, DayJournal journal, MonthJournal monthJournal,
            MonthGoalService monthGoals, WeekCarries carries, WeekBoxes weekBoxes, WeekPlans weekPlans, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.journal = journal;
        this.monthJournal = monthJournal;
        this.monthGoals = monthGoals;
        this.carries = carries;
        this.weekBoxes = weekBoxes;
        this.weekPlans = weekPlans;
        this.clock = clock;
    }

    /**
     * The Month Planner page: a month's numbered Backlog Tasks List and weeks, its Top 3 Goals, its rating and
     * note, tasks still open from earlier months, last week's unfinished tasks, and each week's Top 5 priorities.
     */
    MonthPlanView monthPlan(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        // A month that is already over has nothing to decide about, so it shows no earlier-months list.
        boolean pastMonth = month.isBefore(YearMonth.from(today()));
        List<TaskView> earlier = pastMonth ? List.of() : TaskView.all(tasks.findOpenBeforeMonth(month.toString()));
        List<String> weeks = Calendar.weeksOfMonth(month);
        String thisWeek = Calendar.weekOf(today());
        List<TaskView> notFinished = weeks.contains(thisWeek)
                ? TaskView.all(tasks.findNotFinishedInEarlierWeeks(month.toString(), thisWeek)) : List.of();
        // Each week's Top 5, keeping only tasks that are still in that week
        Map<String, List<Long>> weekTopFive = new LinkedHashMap<>();
        weeks.forEach(w -> weekTopFive.put(w, stillPresent(priorities.forWeek(w), tasks.findByWeek(w))));
        List<WeekCarries.Carry> monthCarries = carries.fromWeeks(weeks);
        List<WeekBox> boxes = weeks.stream().map(w -> weekBoxes.build(w, weekTopFive.get(w), monthCarries, thisWeek)).toList();
        String startWeek = weeks.contains(thisWeek) ? thisWeek : weeks.getFirst();
        List<Task> list = tasks.findMonthList(month.toString());
        List<Task> monthTasks = tasks.findMonthTasks(month.toString());
        return new MonthPlanView(month.toString(), weeks.stream().map(WeekRef::of).toList(),
                TaskView.all(monthTasks), TaskView.all(list), ListCounts.of(list),
                boxes, startWeek, earlier, notFinished, monthCarries,
                monthJournal.ratingFor(month), monthJournal.noteFor(month), monthGoals.forMonth(month), weekTopFive,
                MonthProgress.of(month, monthTasks, today()));
    }

    /**
     * The Month Backlog tab: the numbered Backlog Tasks List cut into columns by {@code sort} (see
     * {@link BacklogSort}). Numbers are the tasks' places on the list, so they are the same in every sort.
     */
    BacklogBoard backlog(String monthText, String sort) {
        YearMonth month = Calendar.parseMonth(monthText);
        List<Task> list = tasks.findMonthList(month.toString());
        List<NumberedTask> numbered = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            numbered.add(new NumberedTask(i + 1, TaskView.of(list.get(i))));
        }
        BacklogSort by = BacklogSort.named(sort);
        return new BacklogBoard(month.toString(), by, by.columns(numbered, Calendar.weeksOfMonth(month)));
    }

    /** The Week Planning tab for one week: see {@link WeekPlanView}. */
    WeekPlanView weekPlan(String weekText) {
        WeekView week = week(weekText);
        return weekPlans.build(week.week().week(), week.unfinishedEarlier(), week.pendingFromEarlierWeeks());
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
                carryForward, listNumbers(onDay));
    }

    /** Each task's number on its own month's Backlog Tasks List (activities and month-less tasks have none). */
    private Map<Long, Integer> listNumbers(List<Task> onDay) {
        Map<Long, Integer> numbers = new LinkedHashMap<>();
        onDay.stream().filter(t -> !t.isActivity() && t.getPlanMonth() != null).map(Task::getPlanMonth).distinct()
                .forEach(m -> {
                    List<Task> list = tasks.findMonthList(m);
                    for (int i = 0; i < list.size(); i++) {
                        numbers.put(list.get(i).getId(), i + 1);
                    }
                });
        Set<Long> wanted = onDay.stream().map(Task::getId).collect(Collectors.toSet());
        numbers.keySet().retainAll(wanted);
        return numbers;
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
