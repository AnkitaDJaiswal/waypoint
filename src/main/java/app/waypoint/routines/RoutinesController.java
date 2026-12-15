package app.waypoint.routines;

import app.waypoint.routines.RoutineService.MonthView;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** In plain words: the waiter for the Daily Routines page. Takes each click from the screen to {@link RoutineService}. */
@RestController
@RequestMapping("/api/routines")
class RoutinesController {

    private final RoutineService routines;

    RoutinesController(RoutineService routines) {
        this.routines = routines;
    }

    @GetMapping("/{month}")
    MonthView month(@PathVariable String month) {
        return routines.month(month);
    }

    record RoutineRequest(String name) {
    }

    @PostMapping("/{month}")
    @ResponseStatus(HttpStatus.CREATED)
    MonthView add(@PathVariable String month, @RequestBody RoutineRequest r) {
        return routines.add(month, r.name());
    }

    @PatchMapping("/item/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rename(@PathVariable long id, @RequestBody RoutineRequest r) {
        routines.rename(id, r.name());
    }

    @DeleteMapping("/{month}/{id}")
    MonthView remove(@PathVariable String month, @PathVariable long id) {
        return routines.remove(id, month);
    }

    record OrderRequest(List<Long> routineIds) {
    }

    @PutMapping("/{month}/order")
    MonthView reorder(@PathVariable String month, @RequestBody OrderRequest r) {
        return routines.reorder(month, r.routineIds());
    }

    record CheckRequest(boolean done) {
    }

    @PutMapping("/item/{id}/checks/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void check(@PathVariable long id, @PathVariable LocalDate day, @RequestBody CheckRequest r) {
        routines.check(id, day, r.done());
    }

    record RestWeekdaysRequest(Set<DayOfWeek> weekdays) {
    }

    @PutMapping("/{month}/{id}/rest-weekdays")
    MonthView restWeekdays(@PathVariable String month, @PathVariable long id, @RequestBody RestWeekdaysRequest r) {
        return routines.setRestWeekdays(month, id, r.weekdays());
    }

    record RestDayRequest(boolean rest) {
    }

    @PutMapping("/item/{id}/rest-days/{day}")
    MonthView restDay(@PathVariable long id, @PathVariable LocalDate day, @RequestBody RestDayRequest r) {
        return routines.setRestDay(id, day, r.rest());
    }
}
