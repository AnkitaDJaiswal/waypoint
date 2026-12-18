package app.waypoint.health;

import app.waypoint.health.ComingUpItem.Kind;
import app.waypoint.health.ComingUpItem.Repeat;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * In plain words: the filing cabinet for the My Health page: body check-ins, test results, the Coming Up list
 * and monthly reviews (tables from V19). Only SQL lives here; the rules are in the services.
 */
@Repository
class MyHealthStore {

    private final NamedParameterJdbcTemplate jdbc;

    MyHealthStore(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // --- body check-ins ---

    /** Check-ins between two days (both included), oldest first. */
    List<BodyCheckin> checkins(LocalDate from, LocalDate to) {
        return jdbc.query("select * from body_checkin where day between :from and :to order by day",
                Map.of("from", from.toString(), "to", to.toString()), (rs, n) -> checkin(rs));
    }

    /** The newest check-in before a day, if any. */
    Optional<BodyCheckin> checkinBefore(LocalDate day) {
        return jdbc.query("select * from body_checkin where day < :day order by day desc limit 1",
                Map.of("day", day.toString()), (rs, n) -> checkin(rs)).stream().findFirst();
    }

    void saveCheckin(BodyCheckin c) {
        Map<String, Object> p = new HashMap<>();
        p.put("day", c.day().toString());
        p.put("weight", c.weightKg());
        p.put("waist", c.waistCm());
        p.put("hips", c.hipsCm());
        p.put("arms", c.armsCm());
        p.put("thighs", c.thighsCm());
        p.put("note", c.note());
        jdbc.update("""
                insert into body_checkin (day, weight_kg, waist_cm, hips_cm, arms_cm, thighs_cm, note)
                values (:day, :weight, :waist, :hips, :arms, :thighs, :note)
                on conflict (day) do update set weight_kg = excluded.weight_kg, waist_cm = excluded.waist_cm,
                  hips_cm = excluded.hips_cm, arms_cm = excluded.arms_cm, thighs_cm = excluded.thighs_cm,
                  note = excluded.note""", p);
    }

    void deleteCheckin(LocalDate day) {
        jdbc.update("delete from body_checkin where day = :day", Map.of("day", day.toString()));
    }

    private static BodyCheckin checkin(ResultSet rs) throws SQLException {
        return new BodyCheckin(LocalDate.parse(rs.getString("day")), decimal(rs, "weight_kg"), decimal(rs, "waist_cm"),
                decimal(rs, "hips_cm"), decimal(rs, "arms_cm"), decimal(rs, "thighs_cm"), rs.getString("note"));
    }

    // --- test results ---

    /** Every test result, newest first. */
    List<TestResult> tests() {
        return jdbc.query("select * from test_result order by day desc, id desc", Map.of(), (rs, n) -> new TestResult(
                rs.getLong("id"), LocalDate.parse(rs.getString("day")), rs.getString("name"), decimal(rs, "value"),
                rs.getString("unit"), rs.getString("note")));
    }

    void addTest(TestResult t) {
        Map<String, Object> p = new HashMap<>();
        p.put("day", t.day().toString());
        p.put("name", t.name());
        p.put("value", t.value());
        p.put("unit", t.unit());
        p.put("note", t.note());
        jdbc.update("insert into test_result (day, name, value, unit, note) values (:day, :name, :value, :unit, :note)", p);
    }

    void deleteTest(long id) {
        jdbc.update("delete from test_result where id = :id", Map.of("id", id));
    }

    // --- Coming Up ---

    /** Items not finished yet, soonest first. */
    List<ComingUpItem> comingUp() {
        return jdbc.query("select * from coming_up where finished = 0 order by due_day, id", Map.of(), (rs, n) -> item(rs));
    }

    Optional<ComingUpItem> item(long id) {
        return jdbc.query("select * from coming_up where id = :id", Map.of("id", id), (rs, n) -> item(rs))
                .stream().findFirst();
    }

    /** Inserts a new item (no id) or saves an existing one. */
    void saveItem(ComingUpItem i) {
        Map<String, Object> p = new HashMap<>();
        p.put("id", i.id());
        p.put("title", i.title());
        p.put("due", i.dueDay().toString());
        p.put("repeat", i.repeat().name());
        p.put("n", i.repeatN());
        p.put("kind", i.kind().name());
        p.put("last", i.lastDone() == null ? null : i.lastDone().toString());
        p.put("finished", i.finished() ? 1 : 0);
        if (i.id() == null) {
            jdbc.update("""
                    insert into coming_up (title, due_day, repeat_kind, repeat_n, kind, last_done, finished)
                    values (:title, :due, :repeat, :n, :kind, :last, :finished)""", p);
        } else {
            jdbc.update("""
                    update coming_up set title = :title, due_day = :due, repeat_kind = :repeat, repeat_n = :n,
                      kind = :kind, last_done = :last, finished = :finished where id = :id""", p);
        }
    }

    void deleteItem(long id) {
        jdbc.update("delete from coming_up where id = :id", Map.of("id", id));
    }

    private static ComingUpItem item(ResultSet rs) throws SQLException {
        String last = rs.getString("last_done");
        return new ComingUpItem(rs.getLong("id"), rs.getString("title"), LocalDate.parse(rs.getString("due_day")),
                Repeat.valueOf(rs.getString("repeat_kind")), rs.getInt("repeat_n"), Kind.valueOf(rs.getString("kind")),
                last == null ? null : LocalDate.parse(last), rs.getInt("finished") == 1);
    }

    // --- monthly reviews ---

    record SavedReview(YearMonth month, LocalDate savedOn, String notes, String nextTargets) {
    }

    Optional<SavedReview> review(YearMonth month) {
        return jdbc.query("select * from health_review where month = :m", Map.of("m", month.toString()),
                (rs, n) -> new SavedReview(YearMonth.parse(rs.getString("month")), LocalDate.parse(rs.getString("saved_on")),
                        rs.getString("notes"), rs.getString("next_targets"))).stream().findFirst();
    }

    void saveReview(SavedReview r) {
        Map<String, Object> p = new HashMap<>();
        p.put("m", r.month().toString());
        p.put("saved", r.savedOn().toString());
        p.put("notes", r.notes());
        p.put("next", r.nextTargets());
        jdbc.update("""
                insert into health_review (month, saved_on, notes, next_targets) values (:m, :saved, :notes, :next)
                on conflict (month) do update set saved_on = excluded.saved_on, notes = excluded.notes,
                  next_targets = excluded.next_targets""", p);
    }

    private static BigDecimal decimal(ResultSet rs, String column) throws SQLException {
        double v = rs.getDouble(column);
        return rs.wasNull() ? null : BigDecimal.valueOf(v).stripTrailingZeros();
    }
}
