package app.waypoint.phonesync;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * In plain words: the filing cabinet for syncing. It stamps every change to a synced table with the time (by
 * database triggers, so no page can forget), and reads and writes rows for the sync file.
 *
 * <p>Only table and column names from {@link SyncTable} reach the SQL text; values are always passed as "?".
 */
@Repository
class SyncStore implements SmartInitializingSingleton {

    enum Mode { ON, AUTO, OFF }

    static final String TRIGGER_PREFIX = "sync_trg_";
    /** The present moment in UTC with milliseconds, as SQLite writes it; the iPhone uses the same text. */
    private static final String NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

    private final JdbcTemplate jdbc;

    SyncStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // --- stamping changes ---

    /** After the migrations, so the triggers always match the current columns. */
    @Override
    public void afterSingletonsInstantiated() {
        dropTriggers();
        jdbc.update("update sync_state set v = 'on' where k = 'mode'");
        tables().forEach(this::createTriggers);
    }

    /** Takes the triggers away on shutdown, so the next start's migrations can change the tables freely. */
    @jakarta.annotation.PreDestroy
    void removeTriggers() {
        try {
            dropTriggers();
        } catch (RuntimeException e) {
            // the database may already be closed; the next start drops them anyway
        }
    }

    private void createTriggers(SyncTable t) {
        String changed = t.columns().stream().map(c -> "OLD." + c + " is not NEW." + c).collect(Collectors.joining(" or "));
        createTrigger(t, "insert", "NEW", "");
        createTrigger(t, "update", "NEW", " and (" + changed + ")");
        createTrigger(t, "delete", "OLD", "");
    }

    /** A second change in the same moment, or after a stamp from a clock that runs ahead, still counts as later. */
    private void createTrigger(SyncTable t, String event, String row, String extra) {
        String key = t.key().stream().map(k -> row + "." + k).collect(Collectors.joining(", "));
        jdbc.execute("""
                create trigger %s after %s on %s
                when (select v from sync_state where k = 'mode') <> 'off'%s begin
                insert into sync_stamp (tbl, key, at) values ('%s', json_array(%s),
                  case (select v from sync_state where k = 'mode') when 'auto' then '' else %s end)
                on conflict (tbl, key) do update set
                  at = case when excluded.at > at then excluded.at else at || '+' end where excluded.at <> '';
                end""".formatted(TRIGGER_PREFIX + t.name() + "_" + event, event, t.name(), extra, t.name(), key, NOW));
    }

    private void dropTriggers() {
        jdbc.queryForList("select name from sqlite_master where type = 'trigger' and name like ?", String.class,
                TRIGGER_PREFIX + "%").forEach(name -> jdbc.execute("drop trigger if exists " + name));
    }

    /** Runs a change in another stamping mode, then goes back to normal. */
    void inMode(Mode mode, Runnable change) {
        setMode(mode);
        try {
            change.run();
        } finally {
            setMode(Mode.ON);
        }
    }

    private void setMode(Mode mode) {
        jdbc.update("update sync_state set v = ? where k = 'mode'", mode.name().toLowerCase());
    }

    // --- rows and stamps ---

    List<SyncTable> tables() {
        return SyncTable.NAMES.stream().map(name -> SyncTable.read(jdbc, name)).toList();
    }

    List<Map<String, Object>> rows(SyncTable t) {
        return jdbc.queryForList("select * from " + t.name() + " order by " + String.join(", ", t.key()));
    }

    /** Key (as JSON) to the time of its last change, for one table. */
    Map<String, String> stamps(SyncTable t) {
        Map<String, String> out = new HashMap<>();
        jdbc.query("select key, at from sync_stamp where tbl = ? order by key",
                rs -> { out.put(rs.getString(1), rs.getString(2)); }, t.name());
        return out;
    }

    void stamp(SyncTable t, String key, String at) {
        jdbc.update("insert into sync_stamp (tbl, key, at) values (?, ?, ?) on conflict (tbl, key) do update set at = excluded.at",
                t.name(), key, at);
    }

    /** False when the row points to something that no longer exists here. */
    boolean parentsExist(SyncTable t, Map<String, Object> values) {
        return t.parents().stream().allMatch(p -> values.get(p.column()) == null || count(
                "select count(*) from " + p.table() + " where " + p.target() + " = ?", values.get(p.column())) > 0);
    }

    /**
     * Two life areas can't have the same name. When the Mac and the iPhone each hold a different one called "Fitness",
     * the one already here becomes "Fitness (5)", so nothing is lost and the file still comes in.
     */
    void makeRoomForName(SyncTable t, Map<String, Object> values) {
        if (t.name().equals("life_area")) {
            jdbc.update("update life_area set name = name || ' (' || id || ')' where name = ? and id <> ?",
                    values.get("name"), values.get("id"));
        }
    }

    void insert(SyncTable t, Map<String, Object> values) {
        String marks = t.columns().stream().map(c -> "?").collect(Collectors.joining(", "));
        jdbc.update("insert into " + t.name() + " (" + String.join(", ", t.columns()) + ") values (" + marks + ")",
                t.columns().stream().map(values::get).toArray());
    }

    void update(SyncTable t, Map<String, Object> values, List<Object> key) {
        String set = t.columns().stream().map(c -> c + " = ?").collect(Collectors.joining(", "));
        Object[] args = java.util.stream.Stream.concat(t.columns().stream().map(values::get), key.stream()).toArray();
        jdbc.update("update " + t.name() + " set " + set + " where " + t.whereKey(), args);
    }

    /** Returns how many rows went (0 or 1). */
    int delete(SyncTable t, List<Object> key) {
        return jdbc.update("delete from " + t.name() + " where " + t.whereKey(), key.toArray());
    }

    int schemaVersion() {
        return count("select max(cast(version as integer)) from flyway_schema_history where success = 1");
    }

    private int count(String sql, Object... args) {
        Integer n = jdbc.queryForObject(sql, Integer.class, args);
        return n == null ? 0 : n;
    }

    // --- what happened last ---

    Optional<String> get(String key) {
        return jdbc.queryForList("select v from sync_state where k = ? and v is not null", String.class, key).stream().findFirst();
    }

    void put(String key, String value) {
        jdbc.update("insert into sync_state (k, v) values (?, ?) on conflict (k) do update set v = excluded.v", key, value);
    }
}
