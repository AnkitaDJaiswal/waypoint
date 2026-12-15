package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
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

/**
 * In plain words: the waiter for the Daily Routines page. Takes each click from the screen to the kitchen:
 * reading goes to {@link RoutineMonthReader}, changes go to {@link RoutineCommands}. It holds no rules itself;
 * it only turns text from the address (like "2026-12") into Java types.
 */
@RestController
@RequestMapping("/api/routines")
class RoutinesController {

    private final RoutineMonthReader reader;
    private final RoutineCommands routines;

    RoutinesController(RoutineMonthReader reader, RoutineCommands routines) {
        this.reader = reader;
        this.routines = routines;
    }

    @GetMapping("/{month}")
    MonthView month(@PathVariable String month) {
        return reader.month(parse(month));
    }

    record RoutineRequest(String name) {
    }

    @PostMapping("/{month}")
    @ResponseStatus(HttpStatus.CREATED)
    MonthView add(@PathVariable String month, @RequestBody RoutineRequest r) {
        return routines.add(parse(month), r.name());
    }

    @PatchMapping("/item/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rename(@PathVariable long id, @RequestBody RoutineRequest r) {
        routines.rename(id, r.name());
    }

    @DeleteMapping("/{month}/{id}")
    MonthView remove(@PathVariable String month, @PathVariable long id) {
        return routines.remove(parse(month), id);
    }

    record OrderRequest(List<Long> routineIds) {
    }

    @PutMapping("/{month}/order")
    MonthView reorder(@PathVariable String month, @RequestBody OrderRequest r) {
        return routines.reorder(parse(month), r.routineIds());
    }

    @PutMapping("/{month}/streak-picks")
    MonthView chooseStreaks(@PathVariable String month, @RequestBody OrderRequest r) {
        return routines.chooseStreaks(parse(month), r.routineIds());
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
        return routines.setRestWeekdays(parse(month), id, r.weekdays());
    }

    record RestDayRequest(boolean rest) {
    }

    @PutMapping("/item/{id}/rest-days/{day}")
    MonthView restDay(@PathVariable long id, @PathVariable LocalDate day, @RequestBody RestDayRequest r) {
        return routines.setRestDay(id, day, r.rest());
    }

    /** "2027-01" to a month; anything else is a friendly 400 error. */
    private static YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }
}
