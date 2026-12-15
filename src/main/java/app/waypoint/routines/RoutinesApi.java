package app.waypoint.routines;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the one door other modules may use to ask Routines for something.
 *
 * <p>The Dashboard needs "how many routine ticks out of how many days" for a week, a month or a quarter.
 * Instead of reading the routine tables itself (and maybe forgetting the rest-day rule), it asks here, and
 * gets the same answer the Daily Routines page shows.
 */
@Component
public class RoutinesApi {

    private final RoutineRepository routines;
    private final Clock clock;

    RoutinesApi(RoutineRepository routines, Clock clock) {
        this.routines = routines;
        this.clock = clock;
    }

    /**
     * Ticks out of days that count between two dates (both included). Days after today, days before a
     * routine joined its list, and rest days are not counted.
     */
    @Transactional(readOnly = true)
    public Tally progress(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(clock);
        LocalDate until = to.isAfter(today) ? today : to;
        if (until.isBefore(from)) {
            return Tally.NONE;
        }
        Map<Long, Set<LocalDate>> ticks = routines.ticks(from, until);
        return routines.listed(YearMonth.from(from), YearMonth.from(until)).stream()
                .map(r -> r.tally(ticks.getOrDefault(r.routineId(), Set.of()), from, until))
                .reduce(Tally.NONE, Tally::plus);
    }
}
