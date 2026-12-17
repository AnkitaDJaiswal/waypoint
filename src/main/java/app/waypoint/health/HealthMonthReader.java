package app.waypoint.health;

import app.waypoint.goals.GoalSource;
import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.GoalCard;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.routines.RoutinesApi.Habit;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: builds the "This Month" tab of My Health. It reads only; the numbers come from Today's Health,
 * the ticks from Daily Routines, and the monthly things (check-in, tests, Coming Up, review) from this page.
 * Every count, percent and "3 days late" is worked out here, so the screen only draws.
 */
@Service
@Transactional
class HealthMonthReader {

    /** The life area whose goals My Health shows. */
    static final String AREA = "Health";

    private final HealthStore health;
    private final MyHealthStore store;
    private final RoutinesApi routines;
    private final GoalsApi goals;
    private final Clock clock;

    HealthMonthReader(HealthStore health, MyHealthStore store, RoutinesApi routines, GoalsApi goals, Clock clock) {
        this.health = health;
        this.store = store;
        this.routines = routines;
        this.goals = goals;
        this.clock = clock;
    }

    /** A measure from the check-in: its value, the change since the check-in before, and its day. */
    record Measure(BigDecimal value, BigDecimal change, LocalDate day) {
    }

    record Summary(int habitsDone, int habitsTarget, Integer habitsPercent, Measure weight, Measure waist,
                   TestResult latestTest) {
    }

    record ComingUpView(long id, String title, LocalDate dueDay, long daysLeft, String when, String repeatText,
                        ComingUpItem.Repeat repeat, int repeatN, ComingUpItem.Kind kind, LocalDate lastDone) {
    }

    record Point(LocalDate day, BigDecimal value) {
    }

    record WeightChart(List<Point> actual, List<Point> plan) {
    }

    record ReviewBanner(String month, boolean saved) {
    }

    record MonthPage(String month, LocalDate today, Summary summary, List<Habit> habits, List<ComingUpView> comingUp,
                     WeightChart weight, List<Point> steps, int stepsTarget, List<BodyCheckin> checkins,
                     List<DailyNumbers> daily, DailyNumbers.Averages averages, HealthTargets targets,
                     ReviewBanner review) {
    }

    MonthPage month(YearMonth month) {
        LocalDate today = LocalDate.now(clock);
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        LocalDate upTo = today.isBefore(last) ? today : last;

        List<Habit> habits = routines.habits(month);
        int done = habits.stream().mapToInt(Habit::monthDone).sum();
        int target = habits.stream().mapToInt(Habit::soFarTarget).sum();
        Integer percent = target == 0 ? null : Math.min(100, (int) Math.round(100.0 * done / target));

        LocalDate yearStart = LocalDate.of(month.getYear(), 1, 1);
        List<BodyCheckin> yearCheckins = store.checkins(yearStart, LocalDate.of(month.getYear(), 12, 31));
        List<BodyCheckin> upToMonth = new ArrayList<>(store.checkins(LocalDate.of(2000, 1, 1), last));
        List<TestResult> tests = store.tests();
        Summary summary = new Summary(done, target, percent, measure(upToMonth, BodyCheckin::weightKg),
                measure(upToMonth, BodyCheckin::waistCm), tests.isEmpty() ? null : tests.getFirst());

        Map<LocalDate, HealthLog> logs = health.logs(first, upTo);
        List<DailyNumbers> daily = new ArrayList<>();
        List<Point> steps = new ArrayList<>();
        logs.forEach((day, log) -> {
            daily.add(DailyNumbers.of(day, log));
            if (log.steps() != null) {
                steps.add(new Point(day, BigDecimal.valueOf(log.steps())));
            }
        });
        HealthTargets targets = health.targetsOn(upTo);

        List<Point> actual = yearCheckins.stream().filter(c -> c.weightKg() != null)
                .map(c -> new Point(c.day(), c.weightKg())).toList();
        WeightChart weight = new WeightChart(actual, plan(month.getYear()));

        return new MonthPage(month.toString(), today, summary, habits, comingUp(today), weight, steps,
                targets.stepsMin(), yearCheckins.reversed(), daily, DailyNumbers.Averages.of(daily), targets,
                habits.isEmpty() ? null : banner(month, today));
    }

    /** The newest check-in that has this measure, and the change from the one before it that has it too. */
    private static Measure measure(List<BodyCheckin> checkins, Function<BodyCheckin, BigDecimal> what) {
        List<BodyCheckin> with = checkins.stream().filter(c -> what.apply(c) != null)
                .sorted(Comparator.comparing(BodyCheckin::day)).toList();
        if (with.isEmpty()) {
            return null;
        }
        BodyCheckin latest = with.getLast();
        BigDecimal change = with.size() < 2 ? null
                : what.apply(latest).subtract(what.apply(with.get(with.size() - 2))).stripTrailingZeros();
        return new Measure(what.apply(latest), change, latest.day());
    }

    /** The dashed plan line: the first Health goal fed by WEIGHT, from its start on 1 January through its milestones. */
    private List<Point> plan(int year) {
        Optional<GoalCard> goal = goals.goalsInArea(year, AREA).stream()
                .filter(g -> g.source() == GoalSource.WEIGHT).findFirst();
        if (goal.isEmpty()) {
            return List.of();
        }
        List<Point> plan = new ArrayList<>();
        plan.add(new Point(LocalDate.of(year, 1, 1), BigDecimal.valueOf(goal.get().start())));
        goal.get().milestones().stream().filter(m -> m.targetDate() != null && m.targetValue() != null)
                .forEach(m -> plan.add(new Point(m.targetDate(), BigDecimal.valueOf(m.targetValue()))));
        return plan;
    }

    private List<ComingUpView> comingUp(LocalDate today) {
        return store.comingUp().stream().map(i -> {
            long left = ChronoUnit.DAYS.between(today, i.dueDay());
            return new ComingUpView(i.id(), i.title(), i.dueDay(), left, when(left), i.repeatText(), i.repeat(),
                    i.repeatN(), i.kind(), i.lastDone());
        }).toList();
    }

    /** "Today", "Tomorrow", "In 6 days", "3 days late". */
    static String when(long daysLeft) {
        if (daysLeft == 0) {
            return "Today";
        }
        if (daysLeft == 1) {
            return "Tomorrow";
        }
        if (daysLeft > 1) {
            return "In " + daysLeft + " days";
        }
        return daysLeft == -1 ? "1 day late" : -daysLeft + " days late";
    }

    /**
     * The "your review is ready" banner, only on the current month: on the last day it offers this month's review,
     * on other days last month's (until it is saved; then it says so quietly). No habits yet = nothing to review.
     */
    private ReviewBanner banner(YearMonth month, LocalDate today) {
        if (!month.equals(YearMonth.from(today))) {
            return null;
        }
        YearMonth reviewed = today.equals(month.atEndOfMonth()) ? month : month.minusMonths(1);
        return new ReviewBanner(reviewed.toString(), store.review(reviewed).isPresent());
    }
}
