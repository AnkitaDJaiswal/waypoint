package app.waypoint.health;

import app.waypoint.health.HealthGoalsReader.GoalsTab;
import app.waypoint.health.HealthMonthReader.MonthPage;
import app.waypoint.health.MyHealthCommands.HabitInput;
import app.waypoint.health.MyHealthCommands.ItemInput;
import app.waypoint.health.MyHealthCommands.ReviewInput;
import app.waypoint.health.PixelsReader.Pixels;
import app.waypoint.health.ReviewReader.Review;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.routines.RoutinesApi.HabitChoice;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * In plain words: the waiter for the My Health page. Reading goes to the readers (This Month, Health Goals,
 * Year in Pixels, the review story); every change goes to {@link MyHealthCommands}. No rules here.
 */
@RestController
@RequestMapping("/api/health")
class MyHealthController {

    private final HealthMonthReader monthReader;
    private final HealthGoalsReader goalsReader;
    private final PixelsReader pixelsReader;
    private final ReviewReader reviewReader;
    private final MyHealthCommands commands;
    private final MyHealthStore store;
    private final RoutinesApi routines;

    MyHealthController(HealthMonthReader monthReader, HealthGoalsReader goalsReader, PixelsReader pixelsReader,
            ReviewReader reviewReader, MyHealthCommands commands, MyHealthStore store, RoutinesApi routines) {
        this.monthReader = monthReader;
        this.goalsReader = goalsReader;
        this.pixelsReader = pixelsReader;
        this.reviewReader = reviewReader;
        this.commands = commands;
        this.store = store;
        this.routines = routines;
    }

    // --- the three tabs ---

    @GetMapping("/month/{month}")
    MonthPage month(@PathVariable String month) {
        return monthReader.month(YearMonth.parse(month));
    }

    @GetMapping("/goals/{year}")
    GoalsTab goals(@PathVariable int year) {
        return goalsReader.year(year);
    }

    @GetMapping("/pixels/{year}")
    Pixels pixels(@PathVariable int year) {
        return pixelsReader.year(year);
    }

    // --- monthly check-in ---

    record CheckinInput(BigDecimal weightKg, BigDecimal waistCm, BigDecimal hipsCm, BigDecimal armsCm,
                        BigDecimal thighsCm, String note) {
    }

    @PutMapping("/checkins/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveCheckin(@PathVariable LocalDate day, @RequestBody CheckinInput in) {
        commands.saveCheckin(new BodyCheckin(day, in.weightKg(), in.waistCm(), in.hipsCm(), in.armsCm(), in.thighsCm(),
                in.note()));
    }

    @DeleteMapping("/checkins/{day}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteCheckin(@PathVariable LocalDate day) {
        commands.deleteCheckin(day);
    }

    // --- test results ---

    @GetMapping("/tests")
    List<TestResult> tests() {
        return store.tests();
    }

    @PostMapping("/tests")
    @ResponseStatus(HttpStatus.CREATED)
    void addTest(@RequestBody TestResult t) {
        commands.addTest(new TestResult(null, t.day(), t.name(), t.value(), t.unit(), t.note()));
    }

    @DeleteMapping("/tests/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTest(@PathVariable long id) {
        commands.deleteTest(id);
    }

    // --- Coming Up ---

    @PostMapping("/coming-up")
    @ResponseStatus(HttpStatus.CREATED)
    void addItem(@RequestBody ItemInput in) {
        commands.addItem(in);
    }

    @PutMapping("/coming-up/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void updateItem(@PathVariable long id, @RequestBody ItemInput in) {
        commands.updateItem(id, in);
    }

    @PostMapping("/coming-up/{id}/done")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void itemDone(@PathVariable long id) {
        commands.itemDone(id);
    }

    @DeleteMapping("/coming-up/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteItem(@PathVariable long id) {
        commands.deleteItem(id);
    }

    // --- monthly review ---

    @GetMapping("/review/{month}")
    Review review(@PathVariable String month) {
        return reviewReader.month(YearMonth.parse(month));
    }

    @PutMapping("/review/{month}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveReview(@PathVariable String month, @RequestBody ReviewInput in) {
        commands.saveReview(YearMonth.parse(month), in);
    }

    // --- habits and order ---

    @GetMapping("/habits/choices/{month}")
    List<HabitChoice> habitChoices(@PathVariable String month) {
        return routines.habitChoices(YearMonth.parse(month));
    }

    @PutMapping("/habits/{routineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveHabit(@PathVariable long routineId, @RequestBody HabitInput in) {
        commands.saveHabit(routineId, in);
    }

    record HabitOrder(String month, List<Long> ids) {
    }

    @PutMapping("/habits/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void orderHabits(@RequestBody HabitOrder in) {
        commands.orderHabits(YearMonth.parse(in.month()), in.ids());
    }

    record GoalOrder(int year, List<Long> ids) {
    }

    @PutMapping("/goals/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void orderGoals(@RequestBody GoalOrder in) {
        commands.orderGoals(in.year(), in.ids());
    }
}
