package app.waypoint.routines;

import java.time.LocalDate;
import java.util.Set;

/**
 * In plain words: "this routine rests on these exact dates", such as a holiday. Set by right-clicking a box.
 * The dates are kept in a hash set, so "is this day one of them?" is answered in one step (O(1)).
 *
 * @param days the single rest days
 */
record SingleDayRest(Set<LocalDate> days) implements RestRule {

    static final SingleDayRest NONE = new SingleDayRest(Set.of());

    SingleDayRest {
        days = Set.copyOf(days);
    }

    @Override
    public boolean restsOn(LocalDate day) {
        return days.contains(day);
    }
}
