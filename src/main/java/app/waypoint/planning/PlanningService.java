package app.waypoint.planning;

import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The planning loop: month backlog, week plans with top 5, day plans with top 3.
 * Nothing here moves a task on its own; every move is something you asked for.
 */
@Service
@Transactional
class PlanningService {

    private final TaskRepository tasks;
    private final Priorities priorities;
    private final DayJournal journal;
    private final MonthJournal monthJournal;
    private final MonthGoalService monthGoals;
    private final Clock clock;

    PlanningService(TaskRepository tasks, Priorities priorities, DayJournal journal, MonthJournal monthJournal,
            MonthGoalService monthGoals, Clock clock) {
        this.tasks = tasks;
        this.priorities = priorities;
        this.journal = journal;
        this.monthJournal = monthJournal;
        this.monthGoals = monthGoals;
        this.clock = clock;
    }

    record WeekRef(String week, LocalDate start, LocalDate end) {
        static WeekRef of(String week) {
            LocalDate monday = Calendar.mondayOf(week);
            return new WeekRef(week, monday, monday.plusDays(6));
        }
    }

    /**
     * The Month Planner page. {@code unfinishedPriorities} lists top 3 tasks from days in earlier months that were
     * never finished (shown only on this month and later ones); {@code rating} and {@code note} are the
     * "How was your month?" stars and one line; {@code goals} are the month's top 3 goals with their steps;
     * {@code weekTopThree} maps each week to the tasks that were in a day's top 3 that week (for the
     * "Only Top 3 Priorities" switch).
     */
    record MonthPlanView(String month, List<WeekRef> weeks, List<TaskView> tasks, List<TaskView> unfinishedPriorities,
            Integer rating, String note, List<MonthGoalService.MonthGoalView> goals,
            Map<String, List<Long>> weekTopThree) {
    }

    /** The "Month at a Glance" calendar: every task planned into the month's weeks. */
    record CalendarView(String month, List<WeekRef> weeks, List<TaskView> tasks) {
    }

    /**
     * A week's plan. {@code unfinishedEarlier} lists top 3 tasks from days before today that were not finished;
     * they are shown on the current week (and later weeks) so you can decide where they go next.
     */
    record WeekView(WeekRef week, String month, List<TaskView> tasks, List<Long> priorities, List<TaskView> unfinishedEarlier) {
    }

    /**
     * A day's plan. {@code rating} is the "How was your day?" stars (1 to 5), or null when not rated;
     * {@code note} is the optional one line about the day.
     */
    record DayView(LocalDate date, String week, boolean today, List<TaskView> tasks, List<Long> priorities,
            List<TaskView> weekPriorities, Integer rating, String note) {
    }

    @Transactional(readOnly = true)
    MonthPlanView monthPlan(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        boolean pastMonth = month.isBefore(YearMonth.from(today()));
        List<TaskView> unfinished = pastMonth ? List.of()
                : views(tasks.findUnfinishedPrioritiesBefore(month.atDay(1).toString()));
        List<String> weeks = Calendar.weeksOfMonth(month);
        Map<String, List<Long>> weekTopThree = new LinkedHashMap<>();
        weeks.forEach(w -> weekTopThree.put(w, priorities.dayPrioritiesInWeek(w)));
        return new MonthPlanView(month.toString(), weeks.stream().map(WeekRef::of).toList(),
                views(tasks.findMonthTasks(month.toString())), unfinished,
                monthJournal.ratingFor(month), monthJournal.noteFor(month), monthGoals.forMonth(month), weekTopThree);
    }

    @Transactional(readOnly = true)
    CalendarView calendar(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        List<String> weeks = Calendar.weeksOfMonth(month);
        List<TaskView> all = weeks.stream().flatMap(w -> tasks.findByWeek(w).stream()).map(TaskView::of).toList();
        return new CalendarView(month.toString(), weeks.stream().map(WeekRef::of).toList(), all);
    }

    /** Rates a month (1 to 5 stars), or clears it when {@code stars} is null. Months ahead can't be rated yet. */
    MonthPlanView rateMonth(String monthText, Integer stars) {
        YearMonth month = startedMonth(monthText, "You can rate a month once it has started");
        monthJournal.setRating(month, stars);
        return monthPlan(month.toString());
    }

    /** Saves the one line about a month (blank clears it). */
    MonthPlanView noteMonth(String monthText, String text) {
        YearMonth month = startedMonth(monthText, "You can write about a month once it has started");
        monthJournal.setNote(month, text);
        return monthPlan(month.toString());
    }

    /**
     * "Bring All": moves every unfinished top 3 task from earlier months into this month's backlog, in one step
     * (so one Undo puts them all back). Only ever runs because the user pressed the button.
     */
    MonthPlanView bringUnfinished(String monthText) {
        YearMonth month = Calendar.parseMonth(monthText);
        for (Task t : tasks.findUnfinishedPrioritiesBefore(month.atDay(1).toString())) {
            moveToMonth(t.getId(), month.toString());
        }
        return monthPlan(month.toString());
    }

    private YearMonth startedMonth(String monthText, String message) {
        YearMonth month = Calendar.parseMonth(monthText);
        if (month.isAfter(YearMonth.from(today()))) {
            throw new IllegalArgumentException(message);
        }
        return month;
    }

    @Transactional(readOnly = true)
    WeekView week(String weekText) {
        String week = Calendar.validWeek(weekText);
        WeekRef ref = WeekRef.of(week);
        List<Task> list = tasks.findByWeek(week);
        LocalDate today = today();
        List<TaskView> unfinished = ref.end().isBefore(today) ? List.of()
                : views(tasks.findUnfinishedPrioritiesBefore(today.toString()));
        return new WeekView(ref, Calendar.monthOfWeek(week).toString(), views(list),
                livePriorities(priorities.forWeek(week), list), unfinished);
    }

    @Transactional(readOnly = true)
    DayView day(LocalDate date) {
        String week = Calendar.weekOf(date);
        List<Task> list = tasks.findByDay(date);
        List<Task> weekTasks = tasks.findByWeek(week);
        Map<Long, Task> byId = weekTasks.stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        List<TaskView> weekTop = livePriorities(priorities.forWeek(week), weekTasks).stream()
                .map(byId::get).map(TaskView::of).toList();
        return new DayView(date, week, date.equals(today()), views(list), livePriorities(priorities.forDay(date), list),
                weekTop, journal.ratingFor(date), journal.noteFor(date));
    }

    /** Rates a day (1 to 5 stars), or clears the rating when {@code stars} is null. Days ahead can't be rated yet. */
    DayView rateDay(LocalDate day, Integer stars) {
        if (day.isAfter(today())) {
            throw new IllegalArgumentException("You can rate a day once it has started");
        }
        journal.setRating(day, stars);
        return day(day);
    }

    /** Saves the one line about a day (blank clears it). Days ahead can't have one yet. */
    DayView noteDay(LocalDate day, String text) {
        if (day.isAfter(today())) {
            throw new IllegalArgumentException("You can write about a day once it has started");
        }
        journal.setNote(day, text);
        return day(day);
    }

    // --- moves ---

    TaskView planForWeek(long taskId, String weekText) {
        String week = Calendar.validWeek(weekText);
        Task t = find(taskId);
        t.planForWeek(week);
        priorities.removeTaskFromWeeksOtherThan(taskId, week);
        priorities.removeTaskFromDaysOtherThan(taskId, t.getPlannedDate());
        return TaskView.of(t);
    }

    TaskView planForDay(long taskId, LocalDate day) {
        Task t = find(taskId);
        t.planForDay(day);
        priorities.removeTaskFromWeeksOtherThan(taskId, t.getPlannedWeek());
        priorities.removeTaskFromDaysOtherThan(taskId, day);
        return TaskView.of(t);
    }

    TaskView unplanDay(long taskId) {
        Task t = find(taskId);
        t.unplanDay();
        priorities.removeTaskFromDaysOtherThan(taskId, null);
        return TaskView.of(t);
    }

    TaskView backToBacklog(long taskId) {
        Task t = find(taskId);
        t.backToBacklog(YearMonth.from(today()).toString());
        priorities.removeTaskFromWeeksOtherThan(taskId, null);
        priorities.removeTaskFromDaysOtherThan(taskId, null);
        return TaskView.of(t);
    }

    /** Moves a task from an earlier month's backlog into this month's. */
    TaskView moveToMonth(long taskId, String monthText) {
        Task t = find(taskId);
        t.backToBacklog(Calendar.parseMonth(monthText).toString());
        priorities.removeTaskFromWeeksOtherThan(taskId, null);
        priorities.removeTaskFromDaysOtherThan(taskId, null);
        return TaskView.of(t);
    }

    // --- priorities ---

    /** Sets the week's top 5. Any task chosen is planned into that week if it was not already. */
    WeekView setWeekPriorities(String weekText, List<Long> taskIds) {
        String week = Calendar.validWeek(weekText);
        List<Long> ids = distinct(taskIds, Priorities.WEEK_LIMIT, "week");
        for (Long id : ids) {
            Task t = find(id);
            if (!week.equals(t.getPlannedWeek())) {
                planForWeek(id, week);
            }
        }
        priorities.setWeek(week, ids);
        return week(week);
    }

    /** Saves the order of a day's tasks, as dragged on the Today page. Tasks not listed keep their place after. */
    DayView setDayOrder(LocalDate day, List<Long> taskIds) {
        List<Long> ids = new ArrayList<>(new LinkedHashSet<>(taskIds == null ? List.of() : taskIds));
        Map<Long, Task> onDay = tasks.findByDay(day).stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        int i = 0;
        for (Long id : ids) {
            Task t = onDay.get(id);
            if (t == null) throw new IllegalArgumentException("Task " + id + " isn't planned for " + day);
            t.setDayOrder(i++);
        }
        return day(day);
    }

    /** Sets the day's top 3. Any task chosen is planned onto that day if it was not already. */
    DayView setDayPriorities(LocalDate day, List<Long> taskIds) {
        List<Long> ids = distinct(taskIds, Priorities.DAY_LIMIT, "day");
        for (Long id : ids) {
            Task t = find(id);
            if (!day.equals(t.getPlannedDate())) {
                planForDay(id, day);
            }
        }
        priorities.setDay(day, ids);
        return day(day);
    }

    // --- helpers ---

    private static List<Long> distinct(List<Long> ids, int limit, String period) {
        List<Long> unique = new ArrayList<>(new LinkedHashSet<>(ids == null ? List.of() : ids));
        if (unique.size() > limit) {
            throw new IllegalArgumentException("Pick at most " + limit + " priorities for a " + period);
        }
        return unique;
    }

    /** Priorities whose task is still in the list (not dropped or moved away). */
    private static List<Long> livePriorities(List<Long> ids, List<Task> present) {
        var presentIds = present.stream().map(Task::getId).collect(Collectors.toSet());
        return ids.stream().filter(presentIds::contains).toList();
    }

    private static List<TaskView> views(List<Task> list) {
        return list.stream().map(TaskView::of).toList();
    }

    private Task find(long id) {
        return tasks.findById(id).orElseThrow(() -> new NotFoundException("Task", id));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
