package app.waypoint.phonesync;

import java.util.List;
import java.util.Map;

/**
 * In plain words: what travels between the Mac and the iPhone. It holds every synced row with the time it last
 * changed, plus the rows that were deleted. Because each file is complete, a lost or repeated file does no harm.
 * The iPhone app writes and reads exactly the same shape ({@code frontend/src/phone/sync.ts}).
 *
 * @param app        always "waypoint-sync"
 * @param format     the version of this shape
 * @param from       "iphone" or "mac"
 * @param sample     true when the iPhone is only trying things out with sample data (never brought in)
 * @param schema     the database version (Flyway) the rows were written with
 * @param exportedAt when the file was made (UTC)
 * @param tables     the rows, by table name
 */
record SyncFile(String app, int format, String from, boolean sample, int schema, String exportedAt,
        Map<String, Table> tables) {

    static final String APP = "waypoint-sync";
    static final int FORMAT = 1;

    /** One table's rows, and the keys of its deleted rows. */
    record Table(List<Row> rows, List<Gone> deleted) {
    }

    /** A row: when it last changed ("" = unknown or automatic) and its columns. */
    record Row(String at, Map<String, Object> values) {
    }

    /** A deleted row: its primary key and when it was deleted. */
    record Gone(String at, List<Object> key) {
    }
}
