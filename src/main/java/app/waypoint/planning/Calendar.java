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
 * Week and month arithmetic. Weeks follow ISO numbering and start on Monday.
 * A week belongs to the month its Thursday falls in, so every week belongs to exactly one month,
 * including weeks that span two months or two years.
 */
public final class Calendar {

    private static final Pattern WEEK = Pattern.compile("(\\d{4})-W(\\d{2})");

    private Calendar() {
    }

    /** "2027-W03" for any day in that week. */
    public static String weekOf(LocalDate date) {
        return "%d-W%02d".formatted(date.get(IsoFields.WEEK_BASED_YEAR), date.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
    }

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

    public static String validWeek(String week) {
        return weekOf(mondayOf(week));
    }

    public static YearMonth monthOfWeek(String week) {
        return YearMonth.from(mondayOf(week).plusDays(3));
    }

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

    public static YearMonth parseMonth(String month) {
        try {
            return YearMonth.parse(month);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Month must look like 2027-01");
        }
    }
}
