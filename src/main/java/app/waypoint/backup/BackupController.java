package app.waypoint.backup;

import java.io.IOException;
import java.util.Map;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/backup")
class BackupController {

    private final BackupService backup;

    BackupController(BackupService backup) {
        this.backup = backup;
    }

    @GetMapping("/export")
    ResponseEntity<byte[]> export() {
        byte[] zip = backup.export();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(backup.exportFileName()).build().toString())
                .body(zip);
    }

    @PostMapping("/restore")
    Map<String, Object> restore(@RequestParam("file") MultipartFile file) throws IOException {
        backup.stageRestore(file.getInputStream());
        return Map.of("restartRequired", true);
    }

    @GetMapping("/restore")
    Map<String, Object> restoreStatus() {
        return Map.of("restartRequired", backup.restorePending());
    }

    @DeleteMapping("/restore")
    Map<String, Object> cancelRestore() {
        backup.cancelRestore();
        return Map.of("restartRequired", false);
    }
}
