package app.waypoint.ai;

import app.waypoint.insights.InsightsService;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
class AiController {

    private static final Logger log = LoggerFactory.getLogger(AiController.class);

    private final AiService ai;

    AiController(AiService ai) {
        this.ai = ai;
    }

    record SettingsRequest(Boolean enabled, String model, String provider) {
    }

    record SmartGoalRequest(String idea, Long lifeAreaId, Integer year) {
    }

    @GetMapping("/status")
    AiService.Status status() {
        return ai.status();
    }

    @PutMapping("/settings")
    AiService.Status settings(@RequestBody SettingsRequest request) {
        return ai.update(request.enabled(), request.model(), request.provider());
    }

    @PostMapping("/smart-goal")
    AiService.SmartGoalDraft smartGoal(@RequestBody SmartGoalRequest request) {
        return ai.smartGoal(request.idea(), request.lifeAreaId(), request.year());
    }

    @PostMapping("/braindump/{id}")
    AiService.BrainDumpSuggestion brainDump(@PathVariable long id) {
        return ai.brainDump(id);
    }

    @PostMapping("/top3/{date}")
    AiService.Top3 top3(@PathVariable LocalDate date) {
        return ai.top3(date);
    }

    @PostMapping("/vision/{year}")
    AiService.VisionDesign vision(@PathVariable int year) {
        return ai.vision(year);
    }

    @PostMapping("/explain")
    AiService.Explanation explain(@RequestParam(defaultValue = "week") String period) {
        InsightsService.Period p;
        try {
            p = InsightsService.Period.valueOf(period.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Period must be week, month or quarter");
        }
        return ai.explain(p);
    }

    @ExceptionHandler(AiUnavailableException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    Map<String, String> unavailable(AiUnavailableException e) {
        if (e.getCause() != null) log.warn("AI call failed: {}", e.getCause().toString());
        return Map.of("message", e.getMessage());
    }
}
