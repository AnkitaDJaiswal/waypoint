package app.waypoint.routines;

import app.waypoint.routines.RoutineService.MonthView;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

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

    record RoutineRequest(String name, Long lifeAreaId) {
    }

    @PostMapping("/{month}")
    @ResponseStatus(HttpStatus.CREATED)
    MonthView add(@PathVariable String month, @RequestBody RoutineRequest r) {
        return routines.add(month, r.name(), r.lifeAreaId());
    }

    @PatchMapping("/item/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void update(@PathVariable long id, @RequestBody RoutineRequest r) {
        routines.update(id, r.name(), r.lifeAreaId());
    }

    @DeleteMapping("/{month}/{id}")
    MonthView remove(@PathVariable String month, @PathVariable long id) {
        return routines.remove(id, month);
    }

    @PostMapping("/{month}/{id}/move")
    MonthView move(@PathVariable String month, @PathVariable long id, @RequestParam int direction) {
        return routines.move(id, month, direction);
    }

    record CheckRequest(boolean done) {
    }

    @PutMapping("/item/{id}/checks/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void check(@PathVariable long id, @PathVariable LocalDate day, @RequestBody CheckRequest r) {
        routines.check(id, day, r.done());
    }
}
