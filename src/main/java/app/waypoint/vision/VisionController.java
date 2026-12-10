package app.waypoint.vision;

import java.io.IOException;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/vision")
class VisionController {

    private final VisionService vision;
    private final VisionImages images;

    VisionController(VisionService vision, VisionImages images) {
        this.vision = vision;
        this.images = images;
    }

    record ThemeRequest(String theme) {
    }

    @GetMapping("/{year:\\d{4}}")
    VisionService.Board board(@PathVariable int year) {
        return vision.board(year);
    }

    @PutMapping("/{year:\\d{4}}/theme")
    VisionService.Board theme(@PathVariable int year, @RequestBody ThemeRequest request) {
        return vision.setTheme(year, request.theme());
    }

    @PostMapping("/{year:\\d{4}}/tiles")
    VisionService.Tile create(@PathVariable int year, @RequestBody VisionService.TileInput input) {
        return vision.create(year, input);
    }

    @PostMapping("/{year:\\d{4}}/from-goals")
    VisionService.Board fromGoals(@PathVariable int year) {
        return vision.addGoalTiles(year);
    }

    @PutMapping("/{year:\\d{4}}/order")
    VisionService.Board order(@PathVariable int year, @RequestBody List<Long> ids) {
        return vision.reorder(year, ids);
    }

    @PutMapping("/tiles/{id}")
    VisionService.Tile update(@PathVariable long id, @RequestBody VisionService.TileInput input) {
        return vision.update(id, input);
    }

    @DeleteMapping("/tiles/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        vision.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(path = "/tiles/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    VisionService.Tile image(@PathVariable long id, @RequestParam("file") MultipartFile file) throws IOException {
        if (file.getSize() > VisionImages.MAX_BYTES) {
            throw new IllegalArgumentException("That picture is over 15 MB. Please pick a smaller one.");
        }
        return vision.setImage(id, file.getBytes());
    }

    @DeleteMapping("/tiles/{id}/image")
    VisionService.Tile removeImage(@PathVariable long id) {
        return vision.removeImage(id);
    }

    @GetMapping("/images/{name}")
    ResponseEntity<byte[]> picture(@PathVariable String name) {
        return images.read(name)
                .map(bytes -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(VisionImages.contentType(name)))
                        .cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(365)).cachePrivate())
                        .header("X-Content-Type-Options", "nosniff")
                        .body(bytes))
                .orElse(ResponseEntity.notFound().build());
    }
}
