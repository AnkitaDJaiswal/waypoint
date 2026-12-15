package app.waypoint.routines;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * In plain words: "this routine rests every Saturday and Sunday". The weekdays are kept in an
 * {@link EnumSet}, which stores the seven days as seven bits, so checking a day is instant.
 *
 * @param weekdays the weekdays the routine rests on; empty means none
 */
record WeeklyRest(Set<DayOfWeek> weekdays) implements RestRule {

    static final WeeklyRest NONE = new WeeklyRest(Set.of());

    WeeklyRest {
        // A private, read-only copy, so nobody can change a rule after it is made (records stay immutable)
        weekdays = weekdays.isEmpty() ? Set.of() : Collections.unmodifiableSet(EnumSet.copyOf(weekdays));
    }

    @Override
    public boolean restsOn(LocalDate day) {
        return weekdays.contains(day.getDayOfWeek());
    }

    /** The weekdays in calendar order (Monday first), for the screen. */
    List<DayOfWeek> inOrder() {
        return weekdays.stream().sorted().toList();
    }
}
