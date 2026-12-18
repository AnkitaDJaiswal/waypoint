package app.waypoint.health;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * In plain words: one line of the "Coming Up" list: something to do on a date, which may repeat.
 *
 * <p>The repeat rules, used when Done is pressed: NONE (once; the item is then finished), DAYS (every
 * {@code repeatN} days after the day it was done), MONTH_DAY (day {@code repeatN} of the next month),
 * MONTH_END (last day of the next month), YEARS (every {@code repeatN} years after the due date).
 */
record ComingUpItem(Long id, String title, LocalDate dueDay, Repeat repeat, int repeatN, Kind kind, LocalDate lastDone,
                    boolean finished) {

    enum Repeat { NONE, DAYS, MONTH_DAY, MONTH_END, YEARS }

    /** Which window Done opens on the screen: the check-in, the review, a test result, or none. */
    enum Kind { CHECKIN, REVIEW, TEST, OTHER }

    ComingUpItem {
        if (title == null || title.isBlank() || dueDay == null) {
            throw new IllegalArgumentException("An item needs a title and a date");
        }
        title = title.strip();
        repeat = repeat == null ? Repeat.NONE : repeat;
        kind = kind == null ? Kind.OTHER : kind;
        if (repeatN < 1 || repeatN > 366) {
            throw new IllegalArgumentException("Repeat must be between 1 and 366");
        }
        if (repeat == Repeat.MONTH_DAY && repeatN > 28) {
            throw new IllegalArgumentException("Pick a day of the month from 1 to 28");
        }
    }

    /**
     * The next date after it is done on {@code doneOn}. "Every N days" counts from the day it was really done
     * (a salon visit 3 days late moves the next one too); monthly and yearly items keep their calendar day.
     */
    LocalDate nextDue(LocalDate doneOn) {
        YearMonth next = YearMonth.from(dueDay.isAfter(doneOn) ? dueDay : doneOn).plusMonths(1);
        return switch (repeat) {
            case NONE -> dueDay;
            case DAYS -> doneOn.plusDays(repeatN);
            case MONTH_DAY -> next.atDay(repeatN);
            case MONTH_END -> next.atEndOfMonth();
            case YEARS -> dueDay.plusYears(repeatN);
        };
    }

    /** The item after pressing Done today. */
    ComingUpItem done(LocalDate today) {
        return new ComingUpItem(id, title, nextDue(today), repeat, repeatN, kind, today, repeat == Repeat.NONE);
    }

    /** "Every 30 days", "1st of every month" ... for the screen. */
    String repeatText() {
        return switch (repeat) {
            case NONE -> "Once";
            case DAYS -> repeatN == 1 ? "Every day" : "Every " + repeatN + " days";
            case MONTH_DAY -> ordinal(repeatN) + " of every month";
            case MONTH_END -> "Last day of every month";
            case YEARS -> repeatN == 1 ? "Every year" : "Every " + repeatN + " years";
        };
    }

    private static String ordinal(int n) {
        String suffix = (n % 100 >= 11 && n % 100 <= 13) ? "th" : switch (n % 10) {
            case 1 -> "st";
            case 2 -> "nd";
            case 3 -> "rd";
            default -> "th";
        };
        return n + suffix;
    }
}
