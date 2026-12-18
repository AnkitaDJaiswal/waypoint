package app.waypoint.goals;

import app.waypoint.goals.GoalViews.GoalDetail;
import app.waypoint.goals.GoalViews.GoalSummary;
import app.waypoint.goals.GoalViews.LifeAreaView;
import app.waypoint.goals.GoalViews.MilestoneView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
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

@RestController
@RequestMapping("/api")
class GoalsController {

    private final GoalService goals;
    private final LifeAreaService areas;

    GoalsController(GoalService goals, LifeAreaService areas) {
        this.goals = goals;
        this.areas = areas;
    }

    // --- life areas ---

    record AreaRequest(String name, String color, Boolean archived) {
    }

    @GetMapping("/life-areas")
    List<LifeAreaView> areas() {
        return areas.all();
    }

    @PostMapping("/life-areas")
    @ResponseStatus(HttpStatus.CREATED)
    LifeAreaView createArea(@RequestBody AreaRequest r) {
        return areas.create(r.name(), r.color());
    }

    @PatchMapping("/life-areas/{id}")
    LifeAreaView updateArea(@PathVariable long id, @RequestBody AreaRequest r) {
        return areas.update(id, r.name(), r.color(), r.archived());
    }

    @PostMapping("/life-areas/{id}/move")
    List<LifeAreaView> moveArea(@PathVariable long id, @RequestParam int direction) {
        areas.move(id, direction);
        return areas.all();
    }

    @DeleteMapping("/life-areas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteArea(@PathVariable long id) {
        areas.delete(id);
    }

    // --- goals ---

    @GetMapping("/goals")
    List<GoalSummary> goals(@RequestParam int year) {
        return goals.goalsForYear(year);
    }

    record OrderRequest(int year, List<Long> ids) {
    }

    /** New order for some of a year's goals (drag by the number); the other goals keep their places. */
    @PutMapping("/goals/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reorder(@RequestBody OrderRequest r) {
        goals.reorder(r.year(), r.ids());
    }

    @GetMapping("/goals/years")
    List<Integer> years() {
        return goals.yearsWithGoals();
    }

    @GetMapping("/goals/{id}")
    GoalDetail goal(@PathVariable long id) {
        return goals.detail(id);
    }

    @PostMapping("/goals")
    @ResponseStatus(HttpStatus.CREATED)
    GoalDetail create(@Valid @RequestBody GoalDetails details) {
        return goals.create(details);
    }

    @PutMapping("/goals/{id}")
    GoalDetail update(@PathVariable long id, @Valid @RequestBody GoalDetails details) {
        return goals.update(id, details);
    }

    @PostMapping("/goals/{id}/complete")
    GoalDetail complete(@PathVariable long id) {
        return goals.complete(id);
    }

    record AbandonRequest(String reason) {
    }

    @PostMapping("/goals/{id}/abandon")
    GoalDetail abandon(@PathVariable long id, @RequestBody AbandonRequest r) {
        return goals.abandon(id, r.reason());
    }

    @PostMapping("/goals/{id}/reopen")
    GoalDetail reopen(@PathVariable long id) {
        return goals.reopen(id);
    }

    @DeleteMapping("/goals/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        goals.delete(id);
    }

    // --- milestones ---

    record MilestoneRequest(String title, LocalDate targetDate, Double targetValue) {
    }

    @PostMapping("/goals/{goalId}/milestones")
    @ResponseStatus(HttpStatus.CREATED)
    MilestoneView addMilestone(@PathVariable long goalId, @RequestBody MilestoneRequest r) {
        return goals.addMilestone(goalId, r.title(), r.targetDate(), r.targetValue());
    }

    @PutMapping("/milestones/{id}")
    MilestoneView updateMilestone(@PathVariable long id, @RequestBody MilestoneRequest r) {
        return goals.updateMilestone(id, r.title(), r.targetDate(), r.targetValue());
    }

    record DoneRequest(boolean done) {
    }

    @PostMapping("/milestones/{id}/done")
    MilestoneView setDone(@PathVariable long id, @RequestBody DoneRequest r) {
        return goals.setMilestoneDone(id, r.done());
    }

    @PostMapping("/milestones/{id}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void moveMilestone(@PathVariable long id, @RequestParam int direction) {
        goals.moveMilestone(id, direction);
    }

    @DeleteMapping("/milestones/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteMilestone(@PathVariable long id) {
        goals.deleteMilestone(id);
    }

    record MilestoneContext(Long milestoneId, String milestoneTitle, Long goalId, String goalTitle, Long lifeAreaId) {
    }

    /** Which goal each milestone belongs to, so planning screens can show it next to a task. */
    @GetMapping("/milestones/context")
    List<MilestoneContext> milestoneContext(@RequestParam List<Long> ids) {
        return goals.milestoneContext(ids);
    }

    // --- progress ---

    record ProgressRequest(LocalDate date, @NotNull ProgressKind kind, @NotNull Double amount, String note) {
    }

    @PostMapping("/goals/{goalId}/progress")
    @ResponseStatus(HttpStatus.CREATED)
    GoalDetail logProgress(@PathVariable long goalId, @Valid @RequestBody ProgressRequest r) {
        return goals.logProgress(goalId, r.date(), r.kind(), r.amount(), r.note());
    }

    @DeleteMapping("/progress/{id}")
    GoalDetail deleteProgress(@PathVariable long id) {
        return goals.deleteProgress(id);
    }
}
