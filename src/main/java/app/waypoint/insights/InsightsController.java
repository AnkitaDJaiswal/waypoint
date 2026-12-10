package app.waypoint.insights;

import app.waypoint.insights.InsightsService.MonthBoard;
import app.waypoint.insights.InsightsService.Period;
import app.waypoint.insights.InsightsService.Trends;
import java.util.Locale;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/insights")
class InsightsController {

    private final InsightsService insights;

    InsightsController(InsightsService insights) {
        this.insights = insights;
    }

    @GetMapping("/board/{month}")
    MonthBoard board(@PathVariable String month) {
        return insights.board(month);
    }

    @GetMapping("/trends")
    Trends trends(@RequestParam(defaultValue = "week") String period, @RequestParam(defaultValue = "8") int count) {
        Period p;
        try {
            p = Period.valueOf(period.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Period must be week, month or quarter");
        }
        return insights.trends(p, count);
    }
}
