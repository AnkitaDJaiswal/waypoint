package app.waypoint.braindump;

import app.waypoint.braindump.BrainDumpService.EntryView;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/braindump")
class BrainDumpController {

    private final BrainDumpService service;

    BrainDumpController(BrainDumpService service) {
        this.service = service;
    }

    @GetMapping
    List<EntryView> list(@RequestParam(defaultValue = "inbox") String view) {
        return service.list(view);
    }

    @GetMapping("/day/{date}")
    List<EntryView> writtenOn(@PathVariable LocalDate date) {
        return service.writtenOn(date);
    }

    @GetMapping("/count")
    Map<String, Long> count() {
        return Map.of("inbox", service.inboxCount());
    }

    record TextRequest(String text) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    EntryView capture(@RequestBody TextRequest r) {
        return service.capture(r.text());
    }

    @PatchMapping("/{id}")
    EntryView edit(@PathVariable long id, @RequestBody TextRequest r) {
        return service.edit(id, r.text());
    }

    record ToTaskRequest(String title, Long lifeAreaId, String backlogMonth, LocalDate plannedDate) {
    }

    @PostMapping("/{id}/to-task")
    EntryView toTask(@PathVariable long id, @RequestBody ToTaskRequest r) {
        return service.toTask(id, r.title(), r.lifeAreaId(), r.backlogMonth(), r.plannedDate());
    }

    record LinkGoalRequest(long goalId) {
    }

    @PostMapping("/{id}/to-goal")
    EntryView toGoal(@PathVariable long id, @RequestBody LinkGoalRequest r) {
        return service.linkGoal(id, r.goalId());
    }

    @PostMapping("/{id}/note")
    EntryView keepAsNote(@PathVariable long id) {
        return service.setStatus(id, EntryStatus.NOTE);
    }

    @PostMapping("/{id}/dismiss")
    EntryView dismiss(@PathVariable long id) {
        return service.setStatus(id, EntryStatus.DISMISSED);
    }

    @PostMapping("/{id}/reopen")
    EntryView reopen(@PathVariable long id) {
        return service.setStatus(id, EntryStatus.NEW);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        service.delete(id);
    }
}
