package app.waypoint.phonesync;

import app.waypoint.system.SafetyCopy;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * In plain words: the postman on the Mac. Each check does two things: bring in a new file from the iPhone (after
 * making a safety copy of the database), and leave a fresh file for the iPhone when something changed here.
 * The open Waypoint page asks for a check when it opens and every half minute after that.
 */
@Service
class PhoneSyncService {

    static final String ON = "on";
    static final String LAST_IN = "last_in";
    static final String LAST_OUT = "last_out";
    static final String LAST_OUT_ROWS = "last_out_rows";

    private final SyncStore store;
    private final SyncMerge merge;
    private final SyncFolder folder;
    private final SafetyCopy safetyCopy;
    private final JsonMapper json;
    private final Clock clock;

    PhoneSyncService(SyncStore store, SyncMerge merge, SyncFolder folder, SafetyCopy safetyCopy, JsonMapper json, Clock clock) {
        this.store = store;
        this.merge = merge;
        this.folder = folder;
        this.safetyCopy = safetyCopy;
        this.json = json;
        this.clock = clock;
    }

    /**
     * What the Settings page shows.
     *
     * @param lastReceived when the iPhone made the last file brought in, or null
     * @param lastSent     when the Mac last wrote its file, or null
     * @param changes      rows changed by this check
     * @param message      what this check did, or a problem, in plain words; null when nothing was checked
     */
    record Status(boolean on, String folder, String lastReceived, String lastSent, int changes, String message) {
    }

    Status status() {
        return status(0, null);
    }

    Status turn(boolean on) {
        store.put(ON, String.valueOf(on));
        return on ? check() : status();
    }

    Status check() {
        if (!isOn()) {
            return status();
        }
        if (!folder.ready()) {
            return status(0, "iCloud Drive was not found on this Mac. Turn it on in System Settings, then try again.");
        }
        Received received;
        try {
            received = receive();
            send();
        } catch (UncheckedIOException e) {
            return status(0, "Waypoint could not open its iCloud Drive folder. If macOS asks, allow access, then try again.");
        }
        return status(received.changes(), received.message());
    }

    private record Received(int changes, String message) {
    }

    private Received receive() {
        Optional<String> text = folder.newestFromIphone();
        if (text.isEmpty()) {
            return new Received(0, "Your Mac's file is ready for the iPhone. No file from the iPhone yet.");
        }
        SyncFile file;
        try {
            file = json.readValue(text.get(), SyncFile.class);
        } catch (JacksonException e) {
            file = null; // for example only half downloaded; the next check tries again
        }
        if (file == null || !SyncFile.APP.equals(file.app()) || file.tables() == null || file.exportedAt() == null) {
            return new Received(0, "The iPhone's file can't be read yet. It may still be downloading from iCloud.");
        }
        if (file.sample()) {
            return new Received(0, "Test file from the iPhone received. It holds sample data, so nothing was changed here.");
        }
        int schema = store.schemaVersion();
        if (file.format() != SyncFile.FORMAT || file.schema() != schema) {
            return new Received(0, file.schema() > schema
                    ? "The iPhone has a newer Waypoint. Update Waypoint on this Mac, then it will sync."
                    : "The iPhone has an older Waypoint. Open it on the iPhone once with internet, then send again.");
        }
        if (file.exportedAt().equals(store.get(LAST_IN).orElse(null))) {
            return new Received(0, "Up to date. Nothing new from the iPhone."); // already brought in
        }
        safetyCopy.make("before-iphone-sync");
        int changes = merge.bringIn(file.tables());
        store.put(LAST_IN, file.exportedAt());
        return new Received(changes, switch (changes) {
            case 0 -> "Up to date. The iPhone's new file held nothing different.";
            case 1 -> "Brought in 1 change from the iPhone.";
            default -> "Brought in " + changes + " changes from the iPhone.";
        });
    }

    /** Leaves a new file only when the rows changed since the last one, so iCloud isn't kept busy for nothing. */
    private void send() {
        Map<String, SyncFile.Table> rows = merge.export();
        String print = Integer.toHexString(store.schemaVersion()) + ":" + fingerprint(json.writeValueAsString(rows));
        if (folder.hasMacFile() && print.equals(store.get(LAST_OUT_ROWS).orElse(null))) {
            return;
        }
        String now = clock.instant().truncatedTo(ChronoUnit.MILLIS).toString();
        folder.writeFromMac(json.writeValueAsString(
                new SyncFile(SyncFile.APP, SyncFile.FORMAT, "mac", false, store.schemaVersion(), now, rows)));
        store.put(LAST_OUT_ROWS, print);
        store.put(LAST_OUT, now);
    }

    private static String fingerprint(String text) {
        try {
            byte[] hash = java.security.MessageDigest.getInstance("SHA-256").digest(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(hash);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // every Java has SHA-256
        }
    }

    private boolean isOn() {
        return store.get(ON).map(Boolean::parseBoolean).orElse(false);
    }

    private Status status(int changes, String message) {
        return new Status(isOn(), folder.toString(), store.get(LAST_IN).orElse(null), store.get(LAST_OUT).orElse(null), changes, message);
    }
}
