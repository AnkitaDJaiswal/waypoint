package app.waypoint.health;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * In plain words: the filing cabinet for Today's Health. Reads and writes the {@code health_day} and
 * {@code health_targets} tables, and nothing else. The rules live in {@link HealthService}.
 */
@Repository
class HealthStore {

    private final NamedParameterJdbcTemplate jdbc;

    HealthStore(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The day's numbers, or {@link HealthLog#EMPTY} when nothing was logged. */
    HealthLog log(LocalDate day) {
        List<HealthLog> rows = jdbc.query("""
                select water_glasses, wake_time, sleep_time, calories, protein_g, steps, weight_kg
                from health_day where day = :day""", Map.of("day", day.toString()), (rs, n) -> new HealthLog(
                rs.getInt("water_glasses"), rs.getString("wake_time"), rs.getString("sleep_time"),
                integer(rs, "calories"), integer(rs, "protein_g"), integer(rs, "steps"), decimal(rs, "weight_kg")));
        return rows.isEmpty() ? HealthLog.EMPTY : rows.getFirst();
    }

    /** Every logged day between two dates (both included), in date order. Days with no row are left out. */
    Map<LocalDate, HealthLog> logs(LocalDate from, LocalDate to) {
        Map<LocalDate, HealthLog> out = new java.util.TreeMap<>();
        jdbc.query("""
                select day, water_glasses, wake_time, sleep_time, calories, protein_g, steps, weight_kg
                from health_day where day between :from and :to order by day""",
                Map.of("from", from.toString(), "to", to.toString()), rs -> {
                    out.put(LocalDate.parse(rs.getString("day")), new HealthLog(rs.getInt("water_glasses"),
                            rs.getString("wake_time"), rs.getString("sleep_time"), integer(rs, "calories"),
                            integer(rs, "protein_g"), integer(rs, "steps"), decimal(rs, "weight_kg")));
                });
        return out;
    }

    /** Saves the whole day (insert or replace). */
    void save(LocalDate day, HealthLog log) {
        jdbc.update("""
                insert into health_day (day, water_glasses, wake_time, sleep_time, calories, protein_g, steps, weight_kg)
                values (:day, :water, :wake, :sleep, :calories, :protein, :steps, :weight)
                on conflict (day) do update set water_glasses = excluded.water_glasses, wake_time = excluded.wake_time,
                  sleep_time = excluded.sleep_time, calories = excluded.calories, protein_g = excluded.protein_g,
                  steps = excluded.steps, weight_kg = excluded.weight_kg""", params(day, log));
    }

    void delete(LocalDate day) {
        jdbc.update("delete from health_day where day = :day", Map.of("day", day.toString()));
    }

    /** The last weight typed before this day: its day and kg. */
    Optional<Weighing> lastWeightBefore(LocalDate day) {
        return jdbc.query("""
                select day, weight_kg from health_day
                where weight_kg is not null and day < :day order by day desc limit 1""",
                Map.of("day", day.toString()),
                (rs, n) -> new Weighing(LocalDate.parse(rs.getString("day")), decimal(rs, "weight_kg"))).stream().findFirst();
    }

    record Weighing(LocalDate day, BigDecimal kg) {
    }

    /** The targets in force on this day: the newest saved row on or before it, else the defaults. */
    HealthTargets targetsOn(LocalDate day) {
        return jdbc.query("""
                select * from health_targets where from_day <= :day order by from_day desc limit 1""",
                Map.of("day", day.toString()), (rs, n) -> new HealthTargets(
                        rs.getInt("water_glasses"), rs.getInt("glass_ml"), rs.getString("wake_by"), rs.getString("sleep_by"),
                        rs.getInt("calories_max"), rs.getInt("protein_min_g"), rs.getInt("steps_min"),
                        DayOfWeek.of(rs.getInt("weigh_in_day")), decimal(rs, "goal_weight_kg"), hidden(rs.getString("hidden"))))
                .stream().findFirst().orElse(HealthTargets.DEFAULTS);
    }

    /** Saves targets that start on {@code from} (saving twice on one day replaces that day's row). */
    void saveTargets(LocalDate from, HealthTargets t) {
        jdbc.update("""
                insert into health_targets (from_day, water_glasses, glass_ml, wake_by, sleep_by, calories_max,
                  protein_min_g, steps_min, weigh_in_day, goal_weight_kg, hidden)
                values (:from, :water, :glass, :wake, :sleep, :calories, :protein, :steps, :weighIn, :goal, :hidden)
                on conflict (from_day) do update set water_glasses = excluded.water_glasses, glass_ml = excluded.glass_ml,
                  wake_by = excluded.wake_by, sleep_by = excluded.sleep_by, calories_max = excluded.calories_max,
                  protein_min_g = excluded.protein_min_g, steps_min = excluded.steps_min,
                  weigh_in_day = excluded.weigh_in_day, goal_weight_kg = excluded.goal_weight_kg, hidden = excluded.hidden""",
                targetParams(from, t));
    }

    private static Map<String, Object> targetParams(LocalDate from, HealthTargets t) {
        Map<String, Object> p = new HashMap<>();
        p.put("from", from.toString());
        p.put("water", t.waterGlasses());
        p.put("glass", t.glassMl());
        p.put("wake", t.wakeBy());
        p.put("sleep", t.sleepBy());
        p.put("calories", t.caloriesMax());
        p.put("protein", t.proteinMin());
        p.put("steps", t.stepsMin());
        p.put("weighIn", t.weighInDay().getValue());
        p.put("goal", t.goalWeight());
        p.put("hidden", t.hidden().stream().map(Enum::name).sorted().collect(Collectors.joining(",")));
        return p;
    }

    private static Map<String, Object> params(LocalDate day, HealthLog log) {
        // A HashMap, because Map.of does not allow the empty (null) values a day can have.
        Map<String, Object> p = new HashMap<>();
        p.put("day", day.toString());
        p.put("water", log.water());
        p.put("wake", log.wake());
        p.put("sleep", log.sleep());
        p.put("calories", log.calories());
        p.put("protein", log.protein());
        p.put("steps", log.steps());
        p.put("weight", log.weight());
        return p;
    }

    private static Integer integer(ResultSet rs, String column) throws SQLException {
        int v = rs.getInt(column);
        return rs.wasNull() ? null : v;
    }

    private static BigDecimal decimal(ResultSet rs, String column) throws SQLException {
        double v = rs.getDouble(column);
        return rs.wasNull() ? null : BigDecimal.valueOf(v).stripTrailingZeros();
    }

    private static Set<HealthItem> hidden(String text) {
        if (text == null || text.isBlank()) {
            return Set.of();
        }
        return EnumSet.copyOf(Arrays.stream(text.split(",")).map(HealthItem::valueOf).toList());
    }
}
