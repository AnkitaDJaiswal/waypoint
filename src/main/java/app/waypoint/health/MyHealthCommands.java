package app.waypoint.health;

import app.waypoint.goals.GoalSource;
import app.waypoint.goals.GoalsApi;
import app.waypoint.health.ComingUpItem.Kind;
import app.waypoint.health.ComingUpItem.Repeat;
import app.waypoint.health.MyHealthStore.SavedReview;
import app.waypoint.routines.HabitPeriod;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.system.NotFoundException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: every change made on the My Health page, with its rules. My Health only takes things that
 * are NOT daily (daily ticks and numbers come from Today and Daily Routines): the monthly check-in, test results,
 * the Coming Up list, the monthly review, which routines are health habits, and the order of habits and goals.
 *
 * <p>Some changes also move goals: a check-in sets the number of goals fed by WEIGHT or WAIST, and a saved review
 * adds one to goals fed by REVIEWS. They also tick the matching Coming Up item, so nothing is done twice.
 */
@Service
@Transactional
class MyHealthCommands {

    private final MyHealthStore store;
    private final GoalsApi goals;
    private final RoutinesApi routines;
    private final Clock clock;

    MyHealthCommands(MyHealthStore store, GoalsApi goals, RoutinesApi routines, Clock clock) {
        this.store = store;
        this.goals = goals;
        this.routines = routines;
        this.clock = clock;
    }

    // --- monthly check-in ---

    void saveCheckin(BodyCheckin c) {
        store.saveCheckin(c);
        feed(c.day(), GoalSource.WEIGHT, c.weightKg());
        feed(c.day(), GoalSource.WAIST, c.waistCm());
        finishDueItem(Kind.CHECKIN, YearMonth.from(c.day()));
    }

    void deleteCheckin(LocalDate day) {
        store.deleteCheckin(day);
    }

    private void feed(LocalDate day, GoalSource source, BigDecimal value) {
        if (value != null) {
            goals.goalsFedBy(day.getYear(), source)
                    .forEach(id -> goals.setValue(id, day, value.doubleValue(), "Monthly check-in"));
        }
    }

    // --- test results ---

    void addTest(TestResult t) {
        store.addTest(t);
        finishDueItem(Kind.TEST, YearMonth.from(t.day()));
    }

    void deleteTest(long id) {
        store.deleteTest(id);
    }

    // --- Coming Up ---

    record ItemInput(String title, LocalDate dueDay, Repeat repeat, Integer repeatN, Kind kind) {
    }

    void addItem(ItemInput in) {
        store.saveItem(new ComingUpItem(null, in.title(), in.dueDay(), in.repeat(), n(in.repeatN()), in.kind(), null, false));
    }

    void updateItem(long id, ItemInput in) {
        ComingUpItem old = item(id);
        store.saveItem(new ComingUpItem(id, in.title(), in.dueDay(), in.repeat(), n(in.repeatN()), in.kind(),
                old.lastDone(), old.finished()));
    }

    /** Done today: a repeating item moves to its next date; a one-time item is finished and leaves the list. */
    void itemDone(long id) {
        store.saveItem(item(id).done(today()));
    }

    void deleteItem(long id) {
        item(id);
        store.deleteItem(id);
    }

    /** Ticks the open item of this kind that is due in this month, if there is one (e.g. the 1st-of-month check-in). */
    private void finishDueItem(Kind kind, YearMonth month) {
        store.comingUp().stream()
                .filter(i -> i.kind() == kind && YearMonth.from(i.dueDay()).equals(month))
                .findFirst().ifPresent(i -> store.saveItem(i.done(today())));
    }

    private ComingUpItem item(long id) {
        return store.item(id).orElseThrow(() -> new NotFoundException("Coming Up item", id));
    }

    private static int n(Integer repeatN) {
        return repeatN == null ? 1 : repeatN;
    }

    // --- monthly review ---

    record ReviewInput(String notes, String nextTargets) {
    }

    /** Saves the month's review. The first save (and only the first) counts one review on goals fed by REVIEWS. */
    void saveReview(YearMonth month, ReviewInput in) {
        Function<String, String> clean = s -> s == null || s.isBlank() ? null : s.strip();
        store.saveReview(new SavedReview(month, today(), clean.apply(in.notes()), clean.apply(in.nextTargets())));
        goals.goalsFedBy(month.getYear(), GoalSource.REVIEWS)
                .forEach(id -> goals.countOnce(id, month.atEndOfMonth(), "Monthly review " + month));
        finishDueItem(Kind.REVIEW, month);
    }

    // --- habits and order ---

    record HabitInput(boolean onHealth, HabitPeriod per, Integer times) {
    }

    void saveHabit(long routineId, HabitInput in) {
        routines.saveHabit(routineId, in.onHealth(), in.per(), in.times() == null ? 1 : in.times());
    }

    void orderHabits(YearMonth month, List<Long> routineIds) {
        routines.reorder(month, routineIds);
    }

    void orderGoals(int year, List<Long> goalIds) {
        goals.reorder(year, goalIds);
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
