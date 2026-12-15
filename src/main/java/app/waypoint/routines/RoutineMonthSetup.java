package app.waypoint.routines;

import java.time.YearMonth;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: gets a month ready the first time it is opened, by copying the latest earlier month's
 * list (with its order and weekly rest days). From then on the month's list is its own, and an emptied list
 * stays empty. One small job, used by both the reader and the commands.
 */
@Component
class RoutineMonthSetup {

    private final RoutineStore store;

    RoutineMonthSetup(RoutineStore store) {
        this.store = store;
    }

    /** Sets the month up if needed. Returns the month it was carried over from, or null. */
    @Transactional
    String ensure(YearMonth month) {
        var planned = store.plannedFrom(month);
        if (planned.isPresent()) {
            return planned.get().isEmpty() ? null : planned.get();
        }
        YearMonth from = store.latestPlannedBefore(month).orElse(null);
        if (from != null) {
            store.copyList(from, month);
        }
        store.markPlanned(month, from);
        return from == null ? null : from.toString();
    }
}
