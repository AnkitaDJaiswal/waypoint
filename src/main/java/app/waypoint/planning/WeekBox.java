package app.waypoint.planning;

import java.time.LocalDate;
import java.util.List;

/**
 * In plain words: everything the week box on the Backlog Planning tab shows for one week, worked out by the
 * server so the screen only has to draw it.
 *
 * @param week        the week's code, such as "2026-W51"
 * @param start       its Monday
 * @param end         its Sunday
 * @param when        THIS, PAST, NEXT or LATER: which badge it gets ("This Week", "Past Week", ...)
 * @param topFive     ids of its Top 5 Priorities, first to last
 * @param others      ids of its Other Important Tasks (If Time Permits), in day order
 * @param done        how many of its tasks are done
 * @param total       how many tasks it holds (cancelled ones are not counted)
 * @param carriedAway tasks that were not finished in this week and were later carried on or left in the list,
 *                    so a past week can say "Carried to Week 3"
 */
record WeekBox(String week, LocalDate start, LocalDate end, When when, List<Long> topFive, List<Long> others,
        int done, int total, List<WeekCarries.Carry> carriedAway) {

    /** Where a week sits compared with this week. */
    enum When {
        THIS, PAST, NEXT, LATER;

        static When of(String week, String thisWeek, String nextWeek) {
            if (week.equals(thisWeek)) return THIS;
            if (week.equals(nextWeek)) return NEXT;
            return week.compareTo(thisWeek) < 0 ? PAST : LATER;
        }
    }
}
