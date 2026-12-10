package app.waypoint.backup;

import app.waypoint.system.WaypointProperties;
import app.waypoint.vision.VisionImages;
import java.util.HashMap;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/**
 * Export and restore.
 *
 * <p>An export is a zip with the database itself (an exact copy, made with SQLite's VACUUM INTO),
 * a readable JSON copy of every table, and a short README. A restore puts the uploaded database
 * next to the live one as {@value RestoreOnStartup#PENDING}; it is swapped in the next time
 * Waypoint starts, and the database it replaces is kept in the backups folder.
 */
@Service
class BackupService {

    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final Path dataDir;
    private final Clock clock;

    BackupService(JdbcTemplate jdbc, JsonMapper json, WaypointProperties properties, Clock clock) {
        this.jdbc = jdbc;
        this.json = json;
        this.dataDir = Path.of(properties.dataDir());
        this.clock = clock;
    }

    String exportFileName() {
        return "waypoint-backup-" + LocalDateTime.now(clock).toLocalDate() + ".zip";
    }

    byte[] export() {
        Path copy = null;
        try {
            copy = Files.createTempFile(dataDir, "export-", ".db");
            Files.delete(copy); // VACUUM INTO needs a path that does not exist yet
            jdbc.execute("VACUUM INTO '" + copy.toAbsolutePath().toString().replace("'", "''") + "'");

            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
                zip.putNextEntry(new ZipEntry("waypoint.db"));
                Files.copy(copy, zip);
                zip.closeEntry();
                zip.putNextEntry(new ZipEntry("data.json"));
                zip.write(json.writerWithDefaultPrettyPrinter().writeValueAsBytes(tables()));
                zip.closeEntry();
                for (Path picture : pictures()) {
                    zip.putNextEntry(new ZipEntry(VisionImages.FOLDER + "/" + picture.getFileName()));
                    Files.copy(picture, zip);
                    zip.closeEntry();
                }
                zip.putNextEntry(new ZipEntry("README.txt"));
                zip.write(readme().getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
            return bytes.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("Export failed", e);
        } finally {
            if (copy != null) {
                try {
                    Files.deleteIfExists(copy);
                } catch (IOException ignored) {
                    // a leftover temp file is harmless
                }
            }
        }
    }

    /** Checks the uploaded backup and stages it to be swapped in at the next start. */
    void stageRestore(InputStream upload) {
        byte[] db = null;
        Map<String, byte[]> pictures = new HashMap<>();
        String prefix = VisionImages.FOLDER + "/";
        try (ZipInputStream zip = new ZipInputStream(upload)) {
            for (ZipEntry e; (e = zip.getNextEntry()) != null; ) {
                if (e.getName().equals("waypoint.db")) {
                    db = zip.readAllBytes();
                } else if (e.getName().startsWith(prefix)
                        && VisionImages.NAME.matcher(e.getName().substring(prefix.length())).matches()) {
                    pictures.put(e.getName().substring(prefix.length()), zip.readAllBytes());
                }
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("That file is not a Waypoint backup (could not read the zip)");
        }
        if (db == null) {
            throw new IllegalArgumentException("That file is not a Waypoint backup (no waypoint.db inside)");
        }
        if (db.length < 16 || !new String(db, 0, 15, StandardCharsets.US_ASCII).equals("SQLite format 3")) {
            throw new IllegalArgumentException("The database inside the backup is damaged");
        }
        try {
            // Pictures have unique names, so adding them now is safe even if the restore is cancelled.
            Path folder = Files.createDirectories(dataDir.resolve(VisionImages.FOLDER));
            for (Map.Entry<String, byte[]> p : pictures.entrySet()) {
                if (!Files.exists(folder.resolve(p.getKey()))) Files.write(folder.resolve(p.getKey()), p.getValue());
            }
            Path staging = dataDir.resolve(RestoreOnStartup.PENDING + ".part");
            Files.write(staging, db);
            Files.move(staging, dataDir.resolve(RestoreOnStartup.PENDING),
                    java.nio.file.StandardCopyOption.REPLACE_EXISTING, java.nio.file.StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not save the backup for restoring", e);
        }
    }

    boolean restorePending() {
        return Files.exists(dataDir.resolve(RestoreOnStartup.PENDING));
    }

    void cancelRestore() {
        try {
            Files.deleteIfExists(dataDir.resolve(RestoreOnStartup.PENDING));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private List<Path> pictures() throws IOException {
        Path folder = dataDir.resolve(VisionImages.FOLDER);
        if (!Files.isDirectory(folder)) return List.of();
        try (var files = Files.list(folder)) {
            return files.filter(f -> VisionImages.NAME.matcher(f.getFileName().toString()).matches()).sorted().toList();
        }
    }

    private Map<String, List<Map<String, Object>>> tables() {
        Map<String, List<Map<String, Object>>> out = new LinkedHashMap<>();
        List<String> names = jdbc.queryForList("""
                select name from sqlite_master where type = 'table'
                and name not like 'sqlite_%' and name <> 'flyway_schema_history' order by name""", String.class);
        for (String name : names) {
            out.put(name, jdbc.queryForList("select * from \"" + name.replace("\"", "\"\"") + "\""));
        }
        return out;
    }

    private String readme() {
        return """
                Waypoint backup, made %s.

                waypoint.db  The complete database. Restore it from Waypoint's Settings page,
                             or copy it into your data folder as waypoint.db while Waypoint is stopped.
                data.json    A readable copy of the same data, one list per table, for your own use.
                vision/      The pictures on your vision boards.
                """.formatted(LocalDateTime.now(clock).withNano(0));
    }
}
