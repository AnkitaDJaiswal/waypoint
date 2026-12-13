package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the diary rules. It looks after "How was your day?" and "How was your month?": the stars and
 * the one-line note. Its one rule is that you can't rate or describe a day or month that hasn't started yet.
 * The saving itself is left to {@link DayJournal} and {@link MonthJournal}.
 */
@Service
@Transactional
class ReflectionService {

    private final DayJournal days;
    private final MonthJournal months;
    private final PlanningViewService views;
    private final Clock clock;

    ReflectionService(DayJournal days, MonthJournal months, PlanningViewService views, Clock clock) {
        this.days = days;
        this.months = months;
        this.views = views;
        this.clock = clock;
    }

    /** Rates a day from 1 to 5 stars, or clears the rating when {@code stars} is null. */
    DayView rateDay(LocalDate day, Integer stars) {
        requireStarted(day, "You can rate a day once it has started");
        days.setRating(day, stars);
        return views.day(day);
    }

    /** Saves the one line about a day; blank text clears it. */
    DayView noteDay(LocalDate day, String text) {
        requireStarted(day, "You can write about a day once it has started");
        days.setNote(day, text);
        return views.day(day);
    }

    /** Rates a month from 1 to 5 stars, or clears the rating when {@code stars} is null. */
    MonthPlanView rateMonth(String monthText, Integer stars) {
        YearMonth month = startedMonth(monthText, "You can rate a month once it has started");
        months.setRating(month, stars);
        return views.monthPlan(month.toString());
    }

    /** Saves the one line about a month; blank text clears it. */
    MonthPlanView noteMonth(String monthText, String text) {
        YearMonth month = startedMonth(monthText, "You can write about a month once it has started");
        months.setNote(month, text);
        return views.monthPlan(month.toString());
    }

    private void requireStarted(LocalDate day, String message) {
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException(message);
        }
    }

    private YearMonth startedMonth(String monthText, String message) {
        YearMonth month = Calendar.parseMonth(monthText);
        if (month.isAfter(YearMonth.now(clock))) {
            throw new IllegalArgumentException(message);
        }
        return month;
    }
}
