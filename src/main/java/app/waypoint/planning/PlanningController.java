package app.waypoint.planning;

import app.waypoint.planning.PlanningService.MonthPlanView;
import app.waypoint.planning.PlanningService.CalendarView;
import app.waypoint.planning.PlanningService.DayView;
import app.waypoint.planning.PlanningService.WeekView;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** In plain words: the waiter for planning. Takes month, week and day requests from the screens to the planner. */
@RestController
@RequestMapping("/api")
class PlanningController {

    private final PlanningService planning;

    PlanningController(PlanningService planning) {
        this.planning = planning;
    }

    @GetMapping("/months/{month}")
    MonthPlanView monthPlan(@PathVariable String month) {
        return planning.monthPlan(month);
    }

    @GetMapping("/months/{month}/calendar")
    CalendarView calendar(@PathVariable String month) {
        return planning.calendar(month);
    }

    @PutMapping("/months/{month}/rating")
    MonthPlanView rateMonth(@PathVariable String month, @RequestBody RatingRequest r) {
        return planning.rateMonth(month, r.stars());
    }

    @PutMapping("/months/{month}/note")
    MonthPlanView noteMonth(@PathVariable String month, @RequestBody NoteRequest r) {
        return planning.noteMonth(month, r.text());
    }

    /** "Bring All": unfinished top 3 tasks from earlier months move into this month's backlog. */
    @PostMapping("/months/{month}/bring-unfinished")
    MonthPlanView bringUnfinished(@PathVariable String month) {
        return planning.bringUnfinished(month);
    }

    @GetMapping("/weeks/{week}")
    WeekView week(@PathVariable String week) {
        return planning.week(week);
    }

    @GetMapping("/days/{date}")
    DayView day(@PathVariable LocalDate date) {
        return planning.day(date);
    }

    record PriorityRequest(List<Long> taskIds) {
    }

    @PutMapping("/weeks/{week}/priorities")
    WeekView setWeekPriorities(@PathVariable String week, @RequestBody PriorityRequest r) {
        return planning.setWeekPriorities(week, r.taskIds());
    }

    @PutMapping("/days/{date}/order")
    DayView setDayOrder(@PathVariable LocalDate date, @RequestBody PriorityRequest r) {
        return planning.setDayOrder(date, r.taskIds());
    }

    @PutMapping("/days/{date}/priorities")
    DayView setDayPriorities(@PathVariable LocalDate date, @RequestBody PriorityRequest r) {
        return planning.setDayPriorities(date, r.taskIds());
    }

    record RatingRequest(Integer stars) {
    }

    @PutMapping("/days/{date}/rating")
    DayView rateDay(@PathVariable LocalDate date, @RequestBody RatingRequest r) {
        return planning.rateDay(date, r.stars());
    }

    record NoteRequest(String text) {
    }

    @PutMapping("/days/{date}/note")
    DayView noteDay(@PathVariable LocalDate date, @RequestBody NoteRequest r) {
        return planning.noteDay(date, r.text());
    }

    /**
     * Moves a task. {@code to} is one of: WEEK (with week), DAY (with date), UNPLAN_DAY (stay in the week),
     * BACKLOG (back to the month backlog), MONTH (with month, for unfinished priorities from earlier months).
     */
    record ScheduleRequest(String to, String week, LocalDate date, String month) {
    }

    @PostMapping("/tasks/{id}/schedule")
    TaskView schedule(@PathVariable long id, @RequestBody ScheduleRequest r) {
        return switch (r.to() == null ? "" : r.to()) {
            case "WEEK" -> planning.planForWeek(id, r.week());
            case "DAY" -> {
                if (r.date() == null) {
                    throw new IllegalArgumentException("Pick a day");
                }
                yield planning.planForDay(id, r.date());
            }
            case "UNPLAN_DAY" -> planning.unplanDay(id);
            case "BACKLOG" -> planning.backToBacklog(id);
            case "MONTH" -> planning.moveToMonth(id, r.month());
            default -> throw new IllegalArgumentException("Unknown move: " + r.to());
        };
    }
}
