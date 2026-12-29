package app.waypoint.phonesync;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * In plain words: the facts about one synced table, read from the database itself: its columns, its primary key
 * and which columns point to another table. So a new column syncs without any change here.
 */
record SyncTable(String name, List<String> columns, List<String> key, List<Parent> parents) {

    /**
     * Every table that syncs, parents before the tables that point to them. A new page on the iPhone adds its
     * tables here and in {@code frontend/src/phone/sync.ts}.
     */
    static final List<String> NAMES =
            List.of("life_area", "routine", "routine_month", "routine_check", "routine_rest_day", "routine_month_plan",
                    "goal", "milestone", "task", "week_priority", "day_priority", "day_rating", "day_note",
                    "health_day", "health_targets", "brain_dump_entry", "activity_day");

    /** "This column holds the id of a row in that table." */
    record Parent(String column, String table, String target) {
    }

    static SyncTable read(JdbcTemplate jdbc, String name) {
        List<String> columns = jdbc.queryForList("select name from pragma_table_info(?) order by cid", String.class, name);
        List<String> key = jdbc.queryForList("select name from pragma_table_info(?) where pk > 0 order by pk", String.class, name);
        List<Parent> parents = jdbc.query("select \"from\", \"table\", \"to\" from pragma_foreign_key_list(?)",
                (rs, i) -> new Parent(rs.getString(1), rs.getString(2), rs.getString(3)), name).stream()
                .filter(p -> NAMES.contains(p.table())).toList();
        return new SyncTable(name, columns, key, parents);
    }

    /** The row's primary key values, in order. */
    List<Object> keyOf(Map<String, Object> values) {
        return key.stream().map(values::get).toList();
    }

    /** "id = ? and month = ?" */
    String whereKey() {
        return key.stream().map(k -> k + " = ?").collect(Collectors.joining(" and "));
    }
}
