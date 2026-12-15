package app.waypoint.health;

import app.waypoint.health.HealthService.DayView;
import app.waypoint.health.HealthService.LogInput;
import app.waypoint.health.HealthService.TargetsInput;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** In plain words: the waiter for Today's Health. Takes the numbers from the screen and passes them to the kitchen. */
@RestController
@RequestMapping("/api/health")
class HealthController {

    private final HealthService service;

    HealthController(HealthService service) {
        this.service = service;
    }

    @GetMapping("/days/{date}")
    DayView day(@PathVariable LocalDate date) {
        return service.day(date);
    }

    @PutMapping("/days/{date}")
    DayView save(@PathVariable LocalDate date, @RequestBody LogInput input) {
        return service.save(date, input);
    }

    @DeleteMapping("/days/{date}")
    DayView clear(@PathVariable LocalDate date) {
        return service.clear(date);
    }

    @GetMapping("/targets")
    HealthTargets targets() {
        return service.currentTargets();
    }

    @PutMapping("/targets")
    HealthTargets saveTargets(@RequestBody TargetsInput input) {
        return service.saveTargets(input);
    }
}
