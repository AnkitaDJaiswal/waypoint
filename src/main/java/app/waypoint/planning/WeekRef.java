package app.waypoint.planning;

import java.time.LocalDate;

/**
 * In plain words: a week as the screens see it: its code (such as "2027-W03") plus its first and last day.
 *
 * <p>A label for one Monday-to-Sunday week, so a screen can show "18 Jan to 24 Jan"
 * without doing any date maths itself.
 */
record WeekRef(String week, LocalDate start, LocalDate end) {

    static WeekRef of(String week) {
        LocalDate monday = Calendar.mondayOf(week);
        return new WeekRef(week, monday, monday.plusDays(6));
    }
}
