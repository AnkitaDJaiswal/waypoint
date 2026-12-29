package app.waypoint.history;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Undo and redo for every change, on every page.
 *
 * <p>Each data table gets three triggers that write the SQL reversing an insert, update or delete into
 * {@code undo_log}. Changes are grouped into steps (one per change request). Undoing a step runs its
 * reversing SQL newest first; while that runs, the triggers record the opposite SQL as a redo step.
 * A new change clears the redo stack. Pictures on disk (vision board) are not part of the history.
 */
@Component
class UndoHistory implements SmartInitializingSingleton {

    static final String TRIGGER_PREFIX = "undo_trg_";
    static final int KEEP_STEPS = 100;

    /** Tables that are bookkeeping, not your data. */
    private static final Set<String> SKIP = Set.of("flyway_schema_history", "undo_step", "undo_log", "undo_state",
            "activity_day", "sync_stamp", "sync_state");

    private static final Logger log = LoggerFactory.getLogger(UndoHistory.class);

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final Clock clock;
    /** One change at a time, so each step records exactly one request's changes. */
    private final ReentrantLock lock = new ReentrantLock();

    UndoHistory(JdbcTemplate jdbc, TransactionTemplate tx, Clock clock) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.clock = clock;
    }

    record State(boolean canUndo, String undoLabel, boolean canRedo, String redoLabel) {
    }

    @Override
    public void afterSingletonsInstantiated() {
        installTriggers();
    }

    /**
     * Takes the triggers away on shutdown, so the next start's migrations change tables without them
     * (they are recreated, matching the new columns, once migrations are done).
     */
    @jakarta.annotation.PreDestroy
    void removeTriggers() {
        try {
            dropTriggers(jdbc);
        } catch (RuntimeException e) {
            log.debug("Couldn't remove undo triggers on shutdown", e);
        }
    }

    /** (Re)creates the triggers, so they always match the current columns after migrations. */
    void installTriggers() {
        dropTriggers(jdbc);
        jdbc.update("update undo_state set v = 'off' where k = 'mode'");
        List<String> tables = jdbc.queryForList(
                "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name", String.class);
        for (String table : tables) {
            if (SKIP.contains(table)) {
                continue;
            }
            List<String> cols = jdbc.queryForList("select name from pragma_table_info(?) order by cid", String.class, table);
            if (cols.isEmpty()) {
                continue;
            }
            String t = ident(table);
            String when = " when (select v from undo_state where k = 'mode') = 'on' begin insert into undo_log (step, sql) values "
                    + "((select cast(v as integer) from undo_state where k = 'step'), ";
            StringBuilder set = new StringBuilder();
            StringBuilder names = new StringBuilder("rowid");
            StringBuilder values = new StringBuilder("'||OLD.rowid||'");
            for (String c : cols) {
                String q = ident(c);
                if (set.length() > 0) {
                    set.append(",");
                }
                set.append(q.replace("'", "''")).append("='||quote(OLD.").append(q).append(")||'");
                names.append(",").append(q.replace("'", "''"));
                values.append(",'||quote(OLD.").append(q).append(")||'");
            }
            String tq = t.replace("'", "''");
            jdbc.execute("create trigger " + ident(TRIGGER_PREFIX + table + "_i") + " after insert on " + t + when
                    + "'delete from " + tq + " where rowid='||NEW.rowid); end");
            jdbc.execute("create trigger " + ident(TRIGGER_PREFIX + table + "_u") + " after update on " + t + when
                    + "'update " + tq + " set " + set + " where rowid='||OLD.rowid); end");
            jdbc.execute("create trigger " + ident(TRIGGER_PREFIX + table + "_d") + " after delete on " + t + when
                    + "'insert into " + tq + " (" + names + ") values (" + values + ")'); end");
        }
        log.debug("Undo history is recording {} tables", tables.size());
    }

    static void dropTriggers(JdbcTemplate jdbc) {
        for (String name : jdbc.queryForList("select name from sqlite_master where type = 'trigger' and name like ?",
                String.class, TRIGGER_PREFIX + "%")) {
            jdbc.execute("drop trigger if exists " + ident(name));
        }
    }

    /** Runs one change as a single undo step. Steps that changed nothing are thrown away. */
    <T> T record(String label, Supplier<T> change) {
        lock.lock();
        try {
            long step = startStep("undo", label);
            T result;
            try {
                result = change.get();
            } finally {
                stop();
            }
            Integer changes = jdbc.queryForObject("select count(*) from undo_log where step = ?", Integer.class, step);
            if (changes == null || changes == 0) {
                deleteStep(step);
            } else {
                clearStack("redo");
                prune();
            }
            return result;
        } finally {
            lock.unlock();
        }
    }

    State state() {
        String undo = top("undo");
        String redo = top("redo");
        return new State(undo != null, undo, redo != null, redo);
    }

    /** Reverses the newest change. Returns false when there is nothing to undo. */
    boolean undo() {
        return replay("undo", "redo");
    }

    /** Puts back the newest undone change. Returns false when there is nothing to redo. */
    boolean redo() {
        return replay("redo", "undo");
    }

    private boolean replay(String from, String to) {
        lock.lock();
        try {
            List<Long> ids = jdbc.queryForList("select id from undo_step where stack = ? order by id desc limit 1", Long.class, from);
            if (ids.isEmpty()) {
                return false;
            }
            long source = ids.getFirst();
            String label = jdbc.queryForObject("select label from undo_step where id = ?", String.class, source);
            tx.executeWithoutResult(status -> {
                jdbc.execute("PRAGMA defer_foreign_keys = ON");
                long target = startStep(to, label);
                try {
                    for (String sql : jdbc.queryForList("select sql from undo_log where step = ? order by seq desc", String.class, source)) {
                        jdbc.execute(sql);
                    }
                } finally {
                    stop();
                }
                deleteStep(source);
                if (target > 0 && Integer.valueOf(0).equals(
                        jdbc.queryForObject("select count(*) from undo_log where step = ?", Integer.class, target))) {
                    deleteStep(target);
                }
            });
            return true;
        } finally {
            lock.unlock();
        }
    }

    private long startStep(String stack, String label) {
        jdbc.update("insert into undo_step (stack, label, at) values (?, ?, ?)", stack, label,
                LocalDateTime.now(clock).withNano(0).toString());
        long id = jdbc.queryForObject("select last_insert_rowid()", Long.class);
        jdbc.update("update undo_state set v = ? where k = 'step'", String.valueOf(id));
        jdbc.update("update undo_state set v = 'on' where k = 'mode'");
        return id;
    }

    private void stop() {
        jdbc.update("update undo_state set v = 'off' where k = 'mode'");
    }

    private void deleteStep(long id) {
        jdbc.update("delete from undo_log where step = ?", id);
        jdbc.update("delete from undo_step where id = ?", id);
    }

    private void clearStack(String stack) {
        jdbc.update("delete from undo_log where step in (select id from undo_step where stack = ?)", stack);
        jdbc.update("delete from undo_step where stack = ?", stack);
    }

    private void prune() {
        jdbc.update("""
                delete from undo_log where step in (select id from undo_step where stack = 'undo'
                and id not in (select id from undo_step where stack = 'undo' order by id desc limit ?))""", KEEP_STEPS);
        jdbc.update("""
                delete from undo_step where stack = 'undo'
                and id not in (select id from undo_step where stack = 'undo' order by id desc limit ?)""", KEEP_STEPS);
    }

    private String top(String stack) {
        List<String> labels = jdbc.queryForList("select label from undo_step where stack = ? order by id desc limit 1", String.class, stack);
        return labels.isEmpty() ? null : labels.getFirst();
    }

    private static String ident(String name) {
        return "\"" + name.replace("\"", "\"\"") + "\"";
    }
}
