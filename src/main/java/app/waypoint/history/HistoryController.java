package app.waypoint.history;

import app.waypoint.history.UndoHistory.State;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/history")
class HistoryController {

    private final UndoHistory history;

    HistoryController(UndoHistory history) {
        this.history = history;
    }

    @GetMapping
    State state() {
        return history.state();
    }

    @PostMapping("/undo")
    State undo() {
        if (!history.undo()) throw new IllegalArgumentException("Nothing to undo");
        return history.state();
    }

    @PostMapping("/redo")
    State redo() {
        if (!history.redo()) throw new IllegalArgumentException("Nothing to redo");
        return history.state();
    }
}
