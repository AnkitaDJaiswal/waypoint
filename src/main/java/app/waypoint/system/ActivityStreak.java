package app.waypoint.system;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The "days in a row" streak: a day counts when anything was added or changed in the app that day
 * (any successful change through the API). Just opening the app doesn't count.
 */
@Component
class ActivityStreak extends OncePerRequestFilter {

    private static final Set<String> READS = Set.of("GET", "HEAD", "OPTIONS");

    private final JdbcTemplate jdbc;
    private final Clock clock;

    ActivityStreak(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return READS.contains(request.getMethod()) || !request.getRequestURI().startsWith("/api/")
                || request.getRequestURI().startsWith("/api/phone-sync"); // syncing runs by itself
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        chain.doFilter(request, response);
        if (response.getStatus() < 400) {
            record(LocalDate.now(clock));
        }
    }

    void record(LocalDate day) {
        try {
            jdbc.update("insert into activity_day (day) values (?) on conflict (day) do nothing", day.toString());
        } catch (RuntimeException e) {
            // Never let streak bookkeeping break a save (e.g. right after a restore swapped the database).
            logger.debug("Couldn't record today's activity", e);
        }
    }

    /** current: days in a row up to today (or yesterday while nothing changed today yet); best: longest ever. */
    record Streak(int current, int best, boolean activeToday) {
    }

    Streak streak() {
        LocalDate today = LocalDate.now(clock);
        List<LocalDate> days = jdbc.query("select day from activity_day where day <= ? order by day",
                (rs, i) -> LocalDate.parse(rs.getString(1)), today.toString());
        int best = 0;
        int run = 0;
        LocalDate previous = null;
        for (LocalDate d : days) {
            run = previous != null && previous.plusDays(1).equals(d) ? run + 1 : 1;
            best = Math.max(best, run);
            previous = d;
        }
        boolean activeToday = today.equals(previous);
        boolean alive = activeToday || today.minusDays(1).equals(previous);
        return new Streak(alive ? run : 0, best, activeToday);
    }
}
