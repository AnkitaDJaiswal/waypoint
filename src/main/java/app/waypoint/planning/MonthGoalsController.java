package app.waypoint.planning;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.OpenGoal;
import app.waypoint.planning.MonthGoalService.MonthGoalView;
import java.time.YearMonth;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * In plain words: the waiter for "Top 3 Goals This Month". Every change answers with the month's goals as they
 * are now, so the screen can simply redraw the card.
 */
@RestController
@RequestMapping("/api")
class MonthGoalsController {

    private final MonthGoalService service;
    private final GoalsApi goals;

    MonthGoalsController(MonthGoalService service, GoalsApi goals) {
        this.service = service;
        this.goals = goals;
    }

    @GetMapping("/months/{month}/goals")
    List<MonthGoalView> list(@PathVariable String month) {
        return service.forMonth(Calendar.parseMonth(month));
    }

    /** Send {@code title} for your own goal, or {@code milestoneId} to link a milestone of an annual goal. */
    record AddRequest(String title, Long milestoneId) {
    }

    @PostMapping("/months/{month}/goals")
    List<MonthGoalView> add(@PathVariable String month, @RequestBody AddRequest r) {
        YearMonth m = Calendar.parseMonth(month);
        service.add(m, r.title(), r.milestoneId());
        return service.forMonth(m);
    }

    record OrderRequest(List<Long> ids) {
    }

    @PutMapping("/months/{month}/goals/order")
    List<MonthGoalView> reorder(@PathVariable String month, @RequestBody OrderRequest r) {
        YearMonth m = Calendar.parseMonth(month);
        service.reorder(m, r.ids());
        return service.forMonth(m);
    }

    record RenameRequest(String title) {
    }

    @PutMapping("/month-goals/{id}")
    List<MonthGoalView> rename(@PathVariable long id, @RequestBody RenameRequest r) {
        return service.forMonth(service.rename(id, r.title()));
    }

    @DeleteMapping("/month-goals/{id}")
    List<MonthGoalView> remove(@PathVariable long id) {
        return service.forMonth(service.remove(id));
    }

    record StepRequest(String title, Long lifeAreaId) {
    }

    @PostMapping("/month-goals/{id}/steps")
    List<MonthGoalView> addStep(@PathVariable long id, @RequestBody StepRequest r) {
        return service.forMonth(service.addStep(id, r.title(), r.lifeAreaId()));
    }

    @PutMapping("/month-goals/{id}/steps/order")
    List<MonthGoalView> orderSteps(@PathVariable long id, @RequestBody OrderRequest r) {
        return service.forMonth(service.orderSteps(id, r.ids()));
    }

    /** Unfinished milestones of this year's active annual goals, to pick from. */
    @GetMapping("/annual-goals/open-milestones")
    List<OpenGoal> openMilestones(@RequestParam int year) {
        return goals.openMilestones(year);
    }
}
