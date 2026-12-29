package app.waypoint.phonesync;

import org.springframework.stereotype.Component;

/**
 * In plain words: the one door other modules use here. A change Waypoint makes by itself, such as copying last
 * month's routines into a new month, runs through this door, so it is marked as "weak".
 *
 * <p>Why: say you tidy January's list on the iPhone, and two days later the Mac opens January for the first time
 * and copies December's list. Without this mark the Mac's copy would look newer and undo your tidying.
 */
@Component
public class AutomaticChanges {

    private final SyncStore store;

    AutomaticChanges(SyncStore store) {
        this.store = store;
    }

    /** Runs the change; any real change to the same rows on the other device then wins over it. */
    public void run(Runnable change) {
        store.inMode(SyncStore.Mode.AUTO, change);
    }
}
