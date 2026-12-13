package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;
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

/**
 * In plain words: the waiter for single tasks. It lists, creates, edits, tags and deletes a task. Moving a task
 * between the backlog, a week and a day goes through {@link PlanningController} instead.
 */
@RestController
@RequestMapping("/api/tasks")
class TasksController {

    private final TaskService tasks;

    TasksController(TaskService tasks) {
        this.tasks = tasks;
    }

    /** Tasks under some milestones: {@code GET /api/tasks?milestoneIds=1,2}. */
    @GetMapping
    List<TaskView> byMilestones(@RequestParam List<Long> milestoneIds) {
        return tasks.forMilestones(milestoneIds);
    }

    record CreateRequest(String title, Long milestoneId, Long lifeAreaId, String planMonth, LocalDate plannedDate,
            TaskKind kind) {
    }

    /** Creates a task; replies 201 Created with the new task. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskView create(@RequestBody CreateRequest r) {
        return tasks.create(r.title(), r.milestoneId(), r.lifeAreaId(), r.planMonth(), r.plannedDate(), r.kind());
    }

    record UpdateRequest(String title, String notes, TaskStatus status, String planMonth, TaskKind kind) {
    }

    /** Changes only the fields sent; the others stay as they are. */
    @PatchMapping("/{id}")
    TaskView update(@PathVariable long id, @RequestBody UpdateRequest r) {
        return tasks.update(id, r.title(), r.notes(), r.status(), r.planMonth(), r.kind());
    }

    record TagRequest(Long lifeAreaId) {
    }

    /** Sets or clears a task's tag (life area). Tags are only shown in hover text. */
    @PutMapping("/{id}/life-area")
    TaskView tag(@PathVariable long id, @RequestBody TagRequest r) {
        return tasks.tag(id, r.lifeAreaId());
    }

    /** Deletes a task for good; replies 204 No Content. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        tasks.delete(id);
    }
}
