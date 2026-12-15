package app.waypoint.routines;

import java.time.LocalDate;

/**
 * In plain words: one reason a routine may rest on a day. "Every Saturday and Sunday" is one rule;
 * "25 December" is another.
 *
 * <p>Why an interface: the rest of the code only ever asks "does this rule rest on that day?". It never
 * needs to know which kind of rule it is talking to. So a new kind of rule (for example "every second
 * Saturday") is one new class, and no existing class changes. In SOLID terms that is the
 * <b>Open/Closed principle</b> (open to new rules, closed to edits), and every rule can stand in for any
 * other (<b>Liskov substitution</b>). In OOP terms it is <b>polymorphism</b>.
 *
 * @see WeeklyRest
 * @see SingleDayRest
 */
interface RestRule {

    /** True when the routine doesn't apply on this day, so the day is left out of every count. */
    boolean restsOn(LocalDate day);
}
