package app.waypoint.phonesync;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * In plain words: the referee. It compares each row in a sync file with the row here, and the <b>later change
 * wins</b>, row by row. A deleted row is a change too. If both have the same time, the Mac's version stays (the
 * iPhone takes the Mac's), so both devices always end up the same.
 *
 * <p>Bringing in the same file twice changes nothing the second time. The iPhone has the same rules in
 * {@code frontend/src/phone/sync.ts}; {@code shared-tests/sync.json} checks both.
 */
@Component
class SyncMerge {

    private final SyncStore store;
    private final JsonMapper json;

    SyncMerge(SyncStore store, JsonMapper json) {
        this.store = store;
        this.json = json;
    }

    /** The whole file for the other device. */
    @Transactional(readOnly = true)
    Map<String, SyncFile.Table> export() {
        Map<String, SyncFile.Table> out = new java.util.LinkedHashMap<>();
        for (SyncTable t : store.tables()) {
            Map<String, String> stamps = store.stamps(t);
            List<SyncFile.Row> rows = store.rows(t).stream()
                    .map(values -> new SyncFile.Row(Objects.requireNonNullElse(stamps.remove(keyText(t.keyOf(values))), ""), values))
                    .toList();
            // What is left has a time but no row: it was deleted
            List<SyncFile.Gone> deleted = stamps.entrySet().stream().sorted(Map.Entry.comparingByKey())
                    .map(e -> new SyncFile.Gone(e.getValue(), List.of(json.readValue(e.getKey(), Object[].class)))).toList();
            out.put(t.name(), new SyncFile.Table(rows, deleted));
        }
        return out;
    }

    /** Brings a file in, all of it or (when something fails) nothing. Returns how many rows changed here. */
    @Transactional
    int bringIn(Map<String, SyncFile.Table> file) {
        int[] changed = {0};
        store.inMode(SyncStore.Mode.OFF, () -> {
            List<SyncTable> tables = store.tables();
            for (SyncTable t : tables) { // parents first, so a new tick finds its new routine
                changed[0] += bringInRows(t, file.get(t.name()));
            }
            for (SyncTable t : tables.reversed()) { // children first
                changed[0] += bringInDeleted(t, file.get(t.name()));
            }
        });
        return changed[0];
    }

    private int bringInRows(SyncTable t, SyncFile.Table incoming) {
        if (incoming == null) {
            return 0;
        }
        Map<String, String> stamps = store.stamps(t);
        Map<String, Map<String, Object>> here = new HashMap<>();
        store.rows(t).forEach(r -> here.put(keyText(t.keyOf(r)), r));
        int changed = 0;
        for (SyncFile.Row row : incoming.rows()) {
            Map<String, Object> values = checked(t, row.values());
            String key = keyText(t.keyOf(values));
            Map<String, Object> mine = here.get(key);
            boolean known = mine != null || stamps.containsKey(key);
            if (known && row.at().compareTo(stamps.getOrDefault(key, "")) <= 0) {
                continue; // ours is as new or newer
            }
            store.stamp(t, key, row.at());
            if (!store.parentsExist(t, values) || (mine != null && sameValues(mine, values))) {
                continue;
            }
            store.makeRoomForName(t, values);
            if (mine == null) {
                store.insert(t, values);
            } else {
                store.update(t, values, t.keyOf(values));
            }
            changed++;
        }
        return changed;
    }

    private int bringInDeleted(SyncTable t, SyncFile.Table incoming) {
        if (incoming == null) {
            return 0;
        }
        Map<String, String> stamps = store.stamps(t);
        int changed = 0;
        for (SyncFile.Gone gone : incoming.deleted()) {
            if (gone.key().size() != t.key().size()) {
                throw new IllegalArgumentException("The sync file is damaged (table " + t.name() + ")");
            }
            String key = keyText(gone.key());
            if (gone.at().compareTo(stamps.getOrDefault(key, "")) < 0) {
                continue; // changed here after it was deleted there, so it stays
            }
            store.stamp(t, key, gone.at());
            changed += store.delete(t, gone.key());
        }
        return changed;
    }

    /** Exactly this table's columns, nothing missing and nothing extra. */
    private static Map<String, Object> checked(SyncTable t, Map<String, Object> values) {
        Set<String> expected = new HashSet<>(t.columns());
        if (values == null || !values.keySet().equals(expected)) {
            throw new IllegalArgumentException("The sync file is damaged (table " + t.name() + ")");
        }
        return values;
    }

    /** Compared as JSON, because the same number can arrive as an Integer or a Long. */
    private boolean sameValues(Map<String, Object> a, Map<String, Object> b) {
        return a.keySet().stream().allMatch(c -> json.writeValueAsString(a.get(c)).equals(json.writeValueAsString(b.get(c))));
    }

    /** The key as compact JSON, the same text SQLite's json_array() writes in the triggers. */
    private String keyText(List<Object> key) {
        return json.writeValueAsString(key);
    }
}
