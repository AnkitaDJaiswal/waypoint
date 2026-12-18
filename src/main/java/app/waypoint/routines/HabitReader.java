package app.waypoint.routines;

import app.waypoint.routines.RoutinesApi.Habit;
import app.waypoint.routines.RoutinesApi.HabitWeek;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import org.springframework.stereotype.Component;

/**
 * In plain words: the score keeper for health habits on the My Health page. For each habit it counts the ticks
 * of every week and of the month, works out the target ("3 a week" means 3 in every week), and the streak.
 *
 * <p>The targets: a daily habit's target is every day that counts (rest days left out); a weekly habit's target
 * is its number of times in every Monday-to-Sunday week, and about times × (days in month ÷ 7) for the month;
 * a monthly habit's target is its number of times in the month.
 *
 * <p>The streaks: a daily habit counts days in a row (rest days are stepped over, see {@link Streaks}); a weekly
 * habit counts weeks in a row that met the target, a monthly habit months in a row. The current week or month
 * never breaks a streak while it is still going.
 */
@Component
class HabitReader {

    private final RoutineStore store;
    private final RoutineMonthSetup setup;
    private final Clock clock;

    HabitReader(RoutineStore store, RoutineMonthSetup setup, Clock clock) {
        this.store = store;
        this.setup = setup;
        this.clock = clock;
    }

    /** The month's health habits, in the month's routine order, each with its weeks, totals and streak. */
    List<Habit> habits(YearMonth month) {
        setup.ensure(month);
        LocalDate today = LocalDate.now(clock);
        LocalDate first = month.atDay(1);
        LocalDate last = month.atEndOfMonth();
        LocalDate from = first.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate to = last.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));

        Map<Long, HabitSetting> settings = store.habitSettings();
        List<ListedRoutine> listed = store.listed(month, month).stream()
                .filter(r -> settings.getOrDefault(r.routineId(), HabitSetting.NONE).onHealth()).toList();
        List<Long> ids = listed.stream().map(ListedRoutine::routineId).toList();
        LocalDate until = to.isAfter(today) ? to : today;
        Map<Long, Set<LocalDate>> ticks = store.ticksUpTo(ids, until);
        Map<Long, List<ListedRoutine>> history = store.history(ids, YearMonth.from(until));

        List<Habit> out = new ArrayList<>();
        for (ListedRoutine r : listed) {
            HabitSetting s = settings.get(r.routineId());
            Set<LocalDate> ticked = ticks.getOrDefault(r.routineId(), Set.of());
            Predicate<LocalDate> rest = RoutineMonthReader.restLookup(history.getOrDefault(r.routineId(), List.of()));

            List<HabitWeek> weeks = new ArrayList<>();
            for (LocalDate monday = from; !monday.isAfter(last); monday = monday.plusWeeks(1)) {
                int done = countBetween(ticked, monday, monday.plusDays(6));
                int target = weekTarget(s, monday, ticked, rest);
                weeks.add(new HabitWeek(monday, done, target, target > 0 && done >= target));
            }
            List<String> days = new ArrayList<>();
            for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
                days.add(dayState(d, ticked, rest, today));
            }
            int monthDone = countBetween(ticked, first, last);
            int monthTarget = monthTarget(s, r, first, last, ticked);
            int soFarTarget = soFarTarget(s, r, first, last, ticked, today);
            out.add(new Habit(r.routineId(), r.name(), s.per(), s.times(), from, days, weeks, monthDone, monthTarget,
                    soFarTarget, streak(s, ticked, rest, today), streakUnit(s.per())));
        }
        return out;
    }

    /** DONE, MISSED, REST or FUTURE for one day (a rest day ticked anyway is DONE). */
    private static String dayState(LocalDate d, Set<LocalDate> ticked, Predicate<LocalDate> rest, LocalDate today) {
        if (ticked.contains(d)) {
            return "DONE";
        }
        if (d.isAfter(today)) {
            return "FUTURE";
        }
        return rest.test(d) ? "REST" : "MISSED";
    }

    private static int weekTarget(HabitSetting s, LocalDate monday, Set<LocalDate> ticked, Predicate<LocalDate> rest) {
        return switch (s.per()) {
            case DAY -> {
                int n = 0;
                for (LocalDate d = monday; d.isBefore(monday.plusDays(7)); d = d.plusDays(1)) {
                    n += !rest.test(d) || ticked.contains(d) ? 1 : 0;
                }
                yield n;
            }
            case WEEK -> s.times();
            case MONTH -> 0; // a monthly habit has no weekly target
        };
    }

    private static int monthTarget(HabitSetting s, ListedRoutine r, LocalDate first, LocalDate last, Set<LocalDate> ticked) {
        return switch (s.per()) {
            case DAY -> r.countedDays(first, last, ticked).size();
            case WEEK -> (int) Math.round(s.times() * first.lengthOfMonth() / 7.0);
            case MONTH -> s.times();
        };
    }

    /** The target up to today: what should be done by now, so a half-way month isn't judged on the whole month. */
    private static int soFarTarget(HabitSetting s, ListedRoutine r, LocalDate first, LocalDate last,
            Set<LocalDate> ticked, LocalDate today) {
        if (today.isBefore(first)) {
            return 0;
        }
        if (today.isAfter(last)) {
            return monthTarget(s, r, first, last, ticked);
        }
        int daysSoFar = today.getDayOfMonth();
        return switch (s.per()) {
            case DAY -> r.countedDays(first, today, ticked).size();
            case WEEK -> (int) Math.round(s.times() * daysSoFar / 7.0);
            case MONTH -> (int) Math.round(s.times() * daysSoFar / (double) first.lengthOfMonth());
        };
    }

    static int streak(HabitSetting s, Set<LocalDate> ticked, Predicate<LocalDate> rest, LocalDate today) {
        if (ticked.isEmpty()) {
            return 0;
        }
        LocalDate oldest = ticked.stream().min(LocalDate::compareTo).orElseThrow();
        return switch (s.per()) {
            case DAY -> Streaks.count(ticked, rest, today);
            case WEEK -> {
                LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                int n = 0;
                // This week counts once it is met; while it isn't, it doesn't break the streak (it isn't over yet).
                if (countBetween(ticked, monday, monday.plusDays(6)) >= s.times()) {
                    n++;
                }
                for (monday = monday.minusWeeks(1); !monday.plusDays(6).isBefore(oldest); monday = monday.minusWeeks(1)) {
                    if (countBetween(ticked, monday, monday.plusDays(6)) < s.times()) {
                        break;
                    }
                    n++;
                }
                yield n;
            }
            case MONTH -> {
                YearMonth m = YearMonth.from(today);
                int n = countBetween(ticked, m.atDay(1), m.atEndOfMonth()) >= s.times() ? 1 : 0;
                for (m = m.minusMonths(1); !m.atEndOfMonth().isBefore(oldest); m = m.minusMonths(1)) {
                    if (countBetween(ticked, m.atDay(1), m.atEndOfMonth()) < s.times()) {
                        break;
                    }
                    n++;
                }
                yield n;
            }
        };
    }

    private static String streakUnit(HabitPeriod per) {
        return switch (per) {
            case DAY -> "days";
            case WEEK -> "weeks";
            case MONTH -> "months";
        };
    }

    static int countBetween(Set<LocalDate> ticked, LocalDate from, LocalDate to) {
        int n = 0;
        for (LocalDate d : ticked) {
            if (!d.isBefore(from) && !d.isAfter(to)) {
                n++;
            }
        }
        return n;
    }
}
