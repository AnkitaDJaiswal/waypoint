package app.waypoint.vision;

import app.waypoint.system.WaypointProperties;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Pictures on the vision board. They are copied into the data folder's {@value #FOLDER}/ folder,
 * so they stay on this computer and a backup export carries them along with the database.
 */
@Component
public class VisionImages {

    /** The folder inside the data folder that holds the pictures. */
    public static final String FOLDER = "vision";
    /** Safe stored names: a random id and a known image extension. */
    public static final Pattern NAME = Pattern.compile("[0-9a-f-]{36}\\.(png|jpg|gif|webp)");
    static final long MAX_BYTES = 15L * 1024 * 1024;

    private final Path folder;

    VisionImages(WaypointProperties properties) {
        this.folder = Path.of(properties.dataDir()).resolve(FOLDER);
    }

    /** Checks the bytes really are a picture the browser can show, and stores them under a new name. */
    String save(byte[] bytes) {
        if (bytes == null || bytes.length == 0) throw new IllegalArgumentException("That file is empty");
        if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("That picture is over 15 MB. Please pick a smaller one.");
        String ext = extension(bytes).orElseThrow(() -> new IllegalArgumentException(
                "Please pick a JPEG, PNG, GIF or WebP picture. (iPhone HEIC photos: export them as JPEG first.)"));
        String name = UUID.randomUUID() + "." + ext;
        try {
            Files.createDirectories(folder);
            Files.write(folder.resolve(name), bytes);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not save the picture", e);
        }
        return name;
    }

    Optional<byte[]> read(String name) {
        if (name == null || !NAME.matcher(name).matches()) return Optional.empty();
        Path file = folder.resolve(name);
        try {
            return Files.exists(file) ? Optional.of(Files.readAllBytes(file)) : Optional.empty();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    void delete(String name) {
        if (name == null || !NAME.matcher(name).matches()) return;
        try {
            Files.deleteIfExists(folder.resolve(name));
        } catch (IOException ignored) {
            // a leftover picture is harmless
        }
    }

    static String contentType(String name) {
        return switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "png" -> "image/png";
            case "gif" -> "image/gif";
            case "webp" -> "image/webp";
            default -> "image/jpeg";
        };
    }

    static Optional<String> extension(byte[] b) {
        if (b.length >= 8 && (b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return Optional.of("png");
        if (b.length >= 3 && (b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return Optional.of("jpg");
        if (b.length >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return Optional.of("gif");
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return Optional.of("webp");
        return Optional.empty();
    }
}
