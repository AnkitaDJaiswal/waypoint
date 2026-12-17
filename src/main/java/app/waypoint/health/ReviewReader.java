package app.waypoint.health;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.GoalCard;
import app.waypoint.health.MyHealthStore.SavedReview;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.routines.RoutinesApi.Habit;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: gathers the monthly review story ("Wrapped"), five slides about one month:
 * 1 habits, 2 body and daily numbers, 3 goals that moved, 4 best streak and milestones met, 5 next month's targets.
 * Everything is counted here; the screen only plays the slides.
 */
@Service
@Transactional
class ReviewReader {

    private final HealthStore health;
    private final MyHealthStore store;
    private final RoutinesApi routines;
    private final GoalsApi goals;
    private final Clock clock;

    ReviewReader(HealthStore health, MyHealthStore store, RoutinesApi routines, GoalsApi goals, Clock clock) {
        this.health = health;
        this.store = store;
        this.routines = routines;
        this.goals = goals;
        this.clock = clock;
    }

    record HabitScore(String name, int done, int target, Integer percent) {
    }

    record HabitsSlide(Integer percent, Integer lastMonthPercent, HabitScore best, List<HabitScore> habits) {
    }

    record Change(BigDecimal from, BigDecimal to, BigDecimal change) {
    }

    record NumbersSlide(Change weight, Change waist, DailyNumbers.Averages averages, int daysLogged) {
    }

    record GoalMove(String title, Integer from, Integer to, int moved) {
    }

    record Streak(String habit, int length, String unit) {
    }

    record MilestoneMet(String goalTitle, String title) {
    }

    record Review(String month, HabitsSlide habits, NumbersSlide numbers, List<GoalMove> goals, Streak bestStreak,
                  List<MilestoneMet> milestonesMet, boolean saved, String notes, String nextTargets) {
    }

    Review month(YearMonth month) {
        LocalDate today = LocalDate.now(clock);
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        LocalDate end = today.isBefore(last) ? today : last;

        List<Habit> habits = routines.habits(month);
        List<HabitScore> scores = habits.stream()
                .map(h -> new HabitScore(h.name(), h.monthDone(), h.monthTarget(), percent(h.monthDone(), h.monthTarget())))
                .toList();
        HabitScore best = scores.stream().filter(s -> s.percent() != null)
                .max(Comparator.comparingInt(HabitScore::percent).thenComparingInt(HabitScore::target)).orElse(null);
        HabitsSlide habitsSlide = new HabitsSlide(total(habits), total(routines.habits(month.minusMonths(1))), best, scores);

        List<BodyCheckin> checkins = store.checkins(LocalDate.of(2000, 1, 1), last.plusDays(1));
        Map<LocalDate, HealthLog> logs = health.logs(first, end);
        List<DailyNumbers> daily = new ArrayList<>();
        logs.forEach((d, l) -> daily.add(DailyNumbers.of(d, l)));
        NumbersSlide numbers = new NumbersSlide(change(checkins, first, last, BodyCheckin::weightKg),
                change(checkins, first, last, BodyCheckin::waistCm), DailyNumbers.Averages.of(daily), daily.size());

        List<GoalCard> before = goals.goalsInArea(month.getYear(), HealthMonthReader.AREA, first.minusDays(1));
        List<GoalCard> after = goals.goalsInArea(month.getYear(), HealthMonthReader.AREA, end);
        List<GoalMove> moves = new ArrayList<>();
        List<MilestoneMet> met = new ArrayList<>();
        for (GoalCard g : after) {
            Integer from = before.stream().filter(b -> b.id() == g.id()).findFirst().map(GoalCard::percent).orElse(null);
            int moved = g.percent() == null ? 0 : g.percent() - (from == null ? 0 : from);
            moves.add(new GoalMove(g.title(), from, g.percent(), moved));
            g.milestones().stream().filter(m -> m.met() && m.targetDate() != null
                            && !m.targetDate().isBefore(first) && !m.targetDate().isAfter(last))
                    .forEach(m -> met.add(new MilestoneMet(g.title(), m.title())));
        }

        Streak streak = habits.stream().max(Comparator.comparingInt(Habit::streak))
                .filter(h -> h.streak() > 0).map(h -> new Streak(h.name(), h.streak(), h.streakUnit())).orElse(null);
        SavedReview saved = store.review(month).orElse(null);
        return new Review(month.toString(), habitsSlide, numbers, moves, streak, met, saved != null,
                saved == null ? null : saved.notes(), saved == null ? null : saved.nextTargets());
    }

    private static Integer total(List<Habit> habits) {
        return percent(habits.stream().mapToInt(Habit::monthDone).sum(), habits.stream().mapToInt(Habit::monthTarget).sum());
    }

    private static Integer percent(int done, int target) {
        return target == 0 ? null : Math.min(100, (int) Math.round(100.0 * done / target));
    }

    /**
     * How a measure changed over the month: from the newest check-in on or before the 1st, to the newest one up to
     * the 1st of the next month (the check-in that closes the month).
     */
    private static Change change(List<BodyCheckin> checkins, LocalDate first, LocalDate last,
            Function<BodyCheckin, BigDecimal> what) {
        BigDecimal from = latest(checkins, first, what);
        BigDecimal to = latest(checkins, last.plusDays(1), what);
        if (from == null && to == null) {
            return null;
        }
        BigDecimal change = from == null || to == null ? null : to.subtract(from).stripTrailingZeros();
        return new Change(from, to, change);
    }

    private static BigDecimal latest(List<BodyCheckin> checkins, LocalDate onOrBefore, Function<BodyCheckin, BigDecimal> what) {
        return checkins.stream().filter(c -> !c.day().isAfter(onOrBefore)).map(what).filter(Objects::nonNull)
                .reduce((a, b) -> b).orElse(null);
    }
}
