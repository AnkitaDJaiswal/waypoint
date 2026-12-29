package app.waypoint.phonesync;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** In plain words: the waiter for iPhone Sync in Settings: show it, switch it on or off, and "Sync Now". */
@RestController
@RequestMapping("/api/phone-sync")
class PhoneSyncController {

    private final PhoneSyncService sync;

    PhoneSyncController(PhoneSyncService sync) {
        this.sync = sync;
    }

    @GetMapping
    PhoneSyncService.Status status() {
        return sync.status();
    }

    record SwitchRequest(boolean on) {
    }

    @PutMapping
    PhoneSyncService.Status turn(@RequestBody SwitchRequest r) {
        return sync.turn(r.on());
    }

    /** What the iPhone changed becomes one Undo step, because every POST is recorded as one. */
    @PostMapping("/check")
    PhoneSyncService.Status check() {
        return sync.check();
    }
}
