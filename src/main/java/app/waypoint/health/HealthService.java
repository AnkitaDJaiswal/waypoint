package app.waypoint.health;

import app.waypoint.health.HealthStore.Weighing;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the rules of Today's Health. Builds the day's picture (numbers, targets, which goals are met,
 * the last weight) and saves what the owner types. New targets always start today, so past days keep theirs.
 */
@Service
@Transactional
class HealthService {

    private final HealthStore store;
    private final Clock clock;

    HealthService(HealthStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    /** Everything the Today line needs for one day. */
    record DayView(LocalDate day, HealthLog log, HealthTargets targets, GoalCheck.Met met, Weighing lastWeight,
                   boolean weighInDay) {
    }

    @Transactional(readOnly = true)
    DayView day(LocalDate day) {
        HealthLog log = store.log(day);
        HealthTargets targets = store.targetsOn(day);
        return new DayView(day, log, targets, GoalCheck.of(log, targets), store.lastWeightBefore(day).orElse(null),
                day.getDayOfWeek() == targets.weighInDay());
    }

    /** The numbers as typed on the screen; any of them may be empty. */
    record LogInput(Integer water, String wake, String sleep, Integer calories, Integer protein, Integer steps,
                    BigDecimal weight) {
    }

    DayView save(LocalDate day, LogInput in) {
        HealthLog log = new HealthLog(in.water() == null ? 0 : in.water(), in.wake(), in.sleep(), in.calories(),
                in.protein(), in.steps(), in.weight());
        store.save(day, log);
        return day(day);
    }

    DayView clear(LocalDate day) {
        store.delete(day);
        return day(day);
    }

    @Transactional(readOnly = true)
    HealthTargets currentTargets() {
        return store.targetsOn(today());
    }

    /** The targets as typed in the "My Health Targets" window. */
    record TargetsInput(int waterGlasses, int glassMl, String wakeBy, String sleepBy, int caloriesMax, int proteinMin,
                        int stepsMin, DayOfWeek weighInDay, BigDecimal goalWeight, Set<HealthItem> hidden) {
    }

    HealthTargets saveTargets(TargetsInput in) {
        if (in.goalWeight() != null && (in.goalWeight().signum() <= 0 || in.goalWeight().compareTo(BigDecimal.valueOf(400)) > 0)) {
            throw new IllegalArgumentException("Goal weight must be between 1 and 400 kg");
        }
        HealthTargets t = new HealthTargets(in.waterGlasses(), in.glassMl(), in.wakeBy(), in.sleepBy(), in.caloriesMax(),
                in.proteinMin(), in.stepsMin(), in.weighInDay(), in.goalWeight(), in.hidden());
        store.saveTargets(today(), t);
        return t;
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
