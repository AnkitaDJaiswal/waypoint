package app.waypoint.health;

import app.waypoint.routines.RoutinesApi;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: builds the read-only "Year in Pixels" tab: one small square per day of the year, coloured by how
 * many health habits were ticked that day (level 0 = none, 4 = all). Plus a few counts: active days, perfect days,
 * the best run and the current run of active days in a row.
 */
@Service
@Transactional(readOnly = true)
class PixelsReader {

    private final RoutinesApi routines;
    private final Clock clock;

    PixelsReader(RoutinesApi routines, Clock clock) {
        this.routines = routines;
        this.clock = clock;
    }

    record HabitName(long id, String name) {
    }

    /** One day: habits ticked (ids), how many, its level 0..4, and whether it is still to come. */
    record Pixel(LocalDate day, List<Long> done, int count, int level, boolean future) {
    }

    record Pixels(int year, List<HabitName> habits, List<Pixel> days, int activeDays, int perfectDays, int bestRun,
                  int currentRun) {
    }

    Pixels year(int year) {
        LocalDate today = LocalDate.now(clock);
        YearMonth listMonth = today.getYear() == year ? YearMonth.from(today) : YearMonth.of(year, 12);
        Map<Long, String> names = routines.healthHabitNames(listMonth);
        int total = names.size();
        LocalDate first = LocalDate.of(year, 1, 1);
        LocalDate last = LocalDate.of(year, 12, 31);
        Map<LocalDate, Set<Long>> ticks = routines.ticksByDay(names.keySet(), first, last);

        List<Pixel> days = new ArrayList<>();
        int active = 0;
        int perfect = 0;
        int run = 0;
        int best = 0;
        for (LocalDate d = first; !d.isAfter(last); d = d.plusDays(1)) {
            List<Long> done = ticks.getOrDefault(d, Set.of()).stream().sorted().toList();
            int count = done.size();
            days.add(new Pixel(d, done, count, level(count, total), d.isAfter(today)));
            if (count > 0) {
                active++;
                run++;
                best = Math.max(best, run);
            } else if (!d.isAfter(today) && !d.equals(today)) {
                run = 0; // today doesn't break the run while it is still going
            }
            perfect += total > 0 && count == total ? 1 : 0;
        }
        int current = 0;
        LocalDate d = ticks.containsKey(today) ? today : today.minusDays(1);
        for (; !d.isBefore(first) && !d.isAfter(last) && ticks.containsKey(d); d = d.minusDays(1)) {
            current++;
        }
        List<HabitName> habits = names.entrySet().stream().map(e -> new HabitName(e.getKey(), e.getValue())).toList();
        return new Pixels(year, habits, days, active, perfect, best, current);
    }

    /** 0 = nothing, else 1..4 by the share of habits done (a quarter or less = 1, all = 4). */
    static int level(int count, int total) {
        if (count == 0 || total == 0) {
            return 0;
        }
        return Math.max(1, Math.min(4, (int) Math.ceil(4.0 * count / total)));
    }
}
