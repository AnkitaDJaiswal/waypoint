package app.waypoint.planning;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * In plain words: week and month maths, shared by the whole app.
 *
 * <p>Weeks are numbered the international (ISO) way and start on Monday, written like
 * "2027-W03". Some weeks cross into a new month or even a new year, so one rule decides where they belong:
 * <b>a week belongs to the month its Thursday falls in</b>. That way every week belongs to exactly one month.
 * The AI and Insights modules use this class too, so every part of the app agrees on what "this week" means.
 */
public final class Calendar {

    private static final Pattern WEEK = Pattern.compile("(\\d{4})-W(\\d{2})");

    private Calendar() {
    }

    /** "2027-W03" for any day in that week. */
    public static String weekOf(LocalDate date) {
        return "%d-W%02d".formatted(date.get(IsoFields.WEEK_BASED_YEAR), date.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
    }

    /** The Monday of a week such as "2027-W03". A badly written or impossible week is refused. */
    public static LocalDate mondayOf(String week) {
        Matcher m = WEEK.matcher(week == null ? "" : week);
        if (!m.matches()) {
            throw new IllegalArgumentException("Week must look like 2027-W03");
        }
        int year = Integer.parseInt(m.group(1));
        int number = Integer.parseInt(m.group(2));
        LocalDate jan4 = LocalDate.of(year, 1, 4);
        if (number < 1 || number > jan4.range(IsoFields.WEEK_OF_WEEK_BASED_YEAR).getMaximum()) {
            throw new IllegalArgumentException("There is no week " + week);
        }
        return jan4.with(IsoFields.WEEK_OF_WEEK_BASED_YEAR, number).with(DayOfWeek.MONDAY);
    }

    /** The week written the standard way, or an error if it isn't a real week. */
    public static String validWeek(String week) {
        return weekOf(mondayOf(week));
    }

    /** The month a week belongs to: the month of its Thursday (Monday plus 3 days). */
    public static YearMonth monthOfWeek(String week) {
        return YearMonth.from(mondayOf(week).plusDays(3));
    }

    /** Every week that belongs to a month, first to last (4 or 5 of them). */
    public static List<String> weeksOfMonth(YearMonth month) {
        List<String> weeks = new ArrayList<>();
        LocalDate monday = month.atDay(1).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        while (!monday.isAfter(month.atEndOfMonth())) {
            if (YearMonth.from(monday.plusDays(3)).equals(month)) {
                weeks.add(weekOf(monday));
            }
            monday = monday.plusWeeks(1);
        }
        return weeks;
    }

    /** Reads a month written like "2027-01", or refuses it with a clear message. */
    public static YearMonth parseMonth(String month) {
        try {
            return YearMonth.parse(month);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }
}
