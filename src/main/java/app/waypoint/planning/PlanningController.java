package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * In plain words: the waiter for planning. It takes month, week and day requests from the screens to the right
 * service and brings the answer back as JSON.
 *
 * <p>Each method below is tied to one web address. No planning rules live here; they live in the services, so
 * the rules stay in one place whatever screen calls them.
 */
@RestController
@RequestMapping("/api")
class PlanningController {

    private final PlanningViewService views;
    private final PriorityService priorities;
    private final TaskMoveService moves;
    private final ReflectionService reflections;

    PlanningController(PlanningViewService views, PriorityService priorities, TaskMoveService moves,
            ReflectionService reflections) {
        this.views = views;
        this.priorities = priorities;
        this.moves = moves;
        this.reflections = reflections;
    }

    // --- the month ---

    /** Month Planner page: {@code GET /api/months/2027-01}. */
    @GetMapping("/months/{month}")
    MonthPlanView monthPlan(@PathVariable String month) {
        return views.monthPlan(month);
    }

    /** Month at a Glance: {@code GET /api/months/2027-01/calendar}. */
    @GetMapping("/months/{month}/calendar")
    CalendarView calendar(@PathVariable String month) {
        return views.calendar(month);
    }

    @PutMapping("/months/{month}/rating")
    MonthPlanView rateMonth(@PathVariable String month, @RequestBody RatingRequest r) {
        return reflections.rateMonth(month, r.stars());
    }

    @PutMapping("/months/{month}/note")
    MonthPlanView noteMonth(@PathVariable String month, @RequestBody NoteRequest r) {
        return reflections.noteMonth(month, r.text());
    }

    /** "Bring All": unfinished top 3 tasks from earlier months move into this month's backlog. */
    @PostMapping("/months/{month}/bring-unfinished")
    MonthPlanView bringUnfinished(@PathVariable String month) {
        moves.bringUnfinishedInto(month);
        return views.monthPlan(month);
    }

    // --- the week and the day ---

    /** Week page: {@code GET /api/weeks/2027-W03}. */
    @GetMapping("/weeks/{week}")
    WeekView week(@PathVariable String week) {
        return views.week(week);
    }

    /** Today page (or any day): {@code GET /api/days/2027-01-18}. */
    @GetMapping("/days/{date}")
    DayView day(@PathVariable LocalDate date) {
        return views.day(date);
    }

    // --- priorities and order ---

    /** A list of task ids, in order. Used for the top 5, the top 3 and the day order. */
    record PriorityRequest(List<Long> taskIds) {
    }

    @PutMapping("/weeks/{week}/priorities")
    WeekView setWeekPriorities(@PathVariable String week, @RequestBody PriorityRequest r) {
        return priorities.setWeekPriorities(week, r.taskIds());
    }

    @PutMapping("/days/{date}/priorities")
    DayView setDayPriorities(@PathVariable LocalDate date, @RequestBody PriorityRequest r) {
        return priorities.setDayPriorities(date, r.taskIds());
    }

    @PutMapping("/days/{date}/order")
    DayView setDayOrder(@PathVariable LocalDate date, @RequestBody PriorityRequest r) {
        return priorities.setDayOrder(date, r.taskIds());
    }

    // --- how was your day (or month) ---

    /** Stars from 1 to 5, or null to clear. */
    record RatingRequest(Integer stars) {
    }

    @PutMapping("/days/{date}/rating")
    DayView rateDay(@PathVariable LocalDate date, @RequestBody RatingRequest r) {
        return reflections.rateDay(date, r.stars());
    }

    /** The one line about the day or month; blank clears it. */
    record NoteRequest(String text) {
    }

    @PutMapping("/days/{date}/note")
    DayView noteDay(@PathVariable LocalDate date, @RequestBody NoteRequest r) {
        return reflections.noteDay(date, r.text());
    }

    // --- moving a task ---

    /** Moves a task. The {@code to} field picks the move; see {@link TaskMove} for the five kinds. */
    @PostMapping("/tasks/{id}/schedule")
    TaskView schedule(@PathVariable long id, @RequestBody MoveRequest r) {
        return TaskMove.named(r.to()).apply(moves, id, r);
    }
}
