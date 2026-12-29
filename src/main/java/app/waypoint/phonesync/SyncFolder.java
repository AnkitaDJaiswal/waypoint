package app.waypoint.phonesync;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * In plain words: the "Waypoint" folder in iCloud Drive that both devices can see. The iPhone's file is only read
 * here and the Mac's file is only written here, so the two devices never write the same file.
 */
@Component
class SyncFolder {

    static final String FROM_MAC = "waypoint-from-mac.json";
    /** Also "waypoint-from-iphone 2.json": the iPhone adds a number when "Keep Both" is chosen. */
    private static final Pattern FROM_IPHONE = Pattern.compile("waypoint-from-iphone.*\\.json");

    private final Path folder;

    SyncFolder(@Value("${waypoint.phone-sync-dir}") String folder) {
        this.folder = Path.of(folder);
    }

    /** True when iCloud Drive (the folder around ours) exists on this Mac. Makes our own folder if needed. */
    boolean ready() {
        if (folder.getParent() == null || !Files.isDirectory(folder.getParent())) {
            return false;
        }
        try {
            Files.createDirectories(folder);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** The newest file saved by the iPhone, if there is one. */
    Optional<String> newestFromIphone() {
        try (Stream<Path> files = Files.list(folder)) {
            Optional<Path> newest = files.filter(f -> FROM_IPHONE.matcher(f.getFileName().toString()).matches())
                    .max(Comparator.comparingLong(f -> f.toFile().lastModified()));
            return newest.isPresent() ? Optional.of(Files.readString(newest.get())) : Optional.empty();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    boolean hasMacFile() {
        return Files.exists(folder.resolve(FROM_MAC));
    }

    /** Written next to the real file first and then swapped in, so nobody ever reads half a file. */
    void writeFromMac(String text) {
        try {
            Path part = folder.resolve("." + FROM_MAC + ".part");
            Files.writeString(part, text);
            Files.move(part, folder.resolve(FROM_MAC), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public String toString() {
        return folder.toString();
    }
}
