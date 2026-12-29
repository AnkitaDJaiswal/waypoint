package app.waypoint.history;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Records every change made through the app's API as one undo step. */
@Component
class UndoRecordingFilter extends OncePerRequestFilter {

    private static final Set<String> READS = Set.of("GET", "HEAD", "OPTIONS");
    /** Not undoable: undo itself, backups and restores, and AI requests (which only suggest). */
    private static final Set<String> SKIP = Set.of("history", "backup", "ai", "system");

    private static final Map<String, String> NOUNS = Map.ofEntries(
            Map.entry("tasks", "task"), Map.entry("days", "day plan"), Map.entry("weeks", "week plan"),
            Map.entry("routines", "routine"), Map.entry("goals", "goal"), Map.entry("milestones", "milestone"),
            Map.entry("braindump", "brain dump"), Map.entry("vision", "vision board"),
            Map.entry("life-areas", "life area"), Map.entry("settings", "setting"), Map.entry("progress", "progress"),
            Map.entry("months", "month plan"), Map.entry("month-goals", "month goal"));

    private final UndoHistory history;

    UndoRecordingFilter(UndoHistory history) {
        this.history = history;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return READS.contains(request.getMethod()) || !uri.startsWith("/api/") || SKIP.contains(section(uri));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String label = label(request.getMethod(), request.getRequestURI());
        try {
            history.record(label, () -> {
                try {
                    chain.doFilter(request, response);
                    return null;
                } catch (IOException | ServletException e) {
                    throw new Wrapped(e);
                }
            });
        } catch (Wrapped w) {
            if (w.getCause() instanceof IOException io) throw io;
            throw (ServletException) w.getCause();
        }
    }

    static String label(String method, String uri) {
        String noun = NOUNS.getOrDefault(section(uri), "change");
        if (uri.startsWith("/api/phone-sync")) return "Bring in iPhone changes";
        if (uri.contains("/schedule")) return "Move " + noun;
        if (uri.contains("/priorities")) return "Change priorities";
        if (uri.contains("/order") || uri.contains("/move")) return "Reorder";
        String period = uri.startsWith("/api/months/") ? "month" : "day";
        if (uri.contains("/bring-unfinished")) return "Bring unfinished priorities";
        if (uri.contains("/rating")) return "Rate the " + period;
        if (uri.contains("/note")) return "Note about the " + period;
        if (uri.contains("/life-area")) return "Change tag";
        if (uri.contains("/checks")) return "Tick routine";
        if (uri.contains("/rest-")) return "Change rest days";
        if (uri.contains("/streak-picks")) return "Choose streaks";
        String verb = switch (method) {
            case "POST" -> "Add";
            case "DELETE" -> "Delete";
            default -> "Change";
        };
        return verb + " " + noun;
    }

    private static String section(String uri) {
        String[] parts = uri.split("/");
        return parts.length > 2 ? parts[2] : "";
    }

    private static final class Wrapped extends RuntimeException {
        Wrapped(Exception cause) {
            super(cause);
        }
    }
}
