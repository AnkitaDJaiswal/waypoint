package app.waypoint;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * In plain words: checks Today's Health. A day's numbers are saved, read back, changed and cleared; goals turn
 * green only when met; the last weight comes from an earlier day; new targets start today and leave past days alone.
 */
@SpringBootTest
@AutoConfigureMockMvc
class HealthApiTests {

    /** "Today" is Tuesday 15 December 2026. Saturday 12 December was a weigh-in day. */
    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2026-12-15T07:30:00Z"), ZoneOffset.UTC);
        }
    }

    @TempDir
    static Path dataDir;

    @DynamicPropertySource
    static void dataFolder(DynamicPropertyRegistry registry) {
        registry.add("waypoint.data-dir", () -> dataDir.toString());
    }

    @Autowired
    MockMvc mvc;

    private ResultActions send(MockHttpServletRequestBuilder req, String json) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void aDayIsLoggedReadChangedAndCleared() throws Exception {
        // Nothing logged yet: 0 glasses, empty values, the default targets (10 glasses, Saturday weigh-in)
        mvc.perform(get("/api/health/days/2026-12-14"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.log.water").value(0))
                .andExpect(jsonPath("$.log.calories").isEmpty())
                .andExpect(jsonPath("$.targets.waterGlasses").value(10))
                .andExpect(jsonPath("$.targets.weighInDay").value("SATURDAY"))
                .andExpect(jsonPath("$.met.steps").value(false));

        // Saturday's weight, then a full Monday
        send(put("/api/health/days/2026-12-12"), "{\"weight\":62.4}").andExpect(status().isOk())
                .andExpect(jsonPath("$.weighInDay").value(true));
        send(put("/api/health/days/2026-12-14"), """
                {"water":6,"wake":"06:40","sleep":"22:50","calories":1650,"protein":72,"steps":8230}""")
                .andExpect(jsonPath("$.log.water").value(6))
                .andExpect(jsonPath("$.log.wake").value("06:40"))
                .andExpect(jsonPath("$.met.water").value(false))
                .andExpect(jsonPath("$.met.wake").value(false))
                .andExpect(jsonPath("$.met.sleep").value(true))
                .andExpect(jsonPath("$.met.calories").value(true))
                .andExpect(jsonPath("$.met.protein").value(false))
                .andExpect(jsonPath("$.met.steps").value(true))
                .andExpect(jsonPath("$.lastWeight.day").value("2026-12-12"))
                .andExpect(jsonPath("$.lastWeight.kg").value(62.4))
                .andExpect(jsonPath("$.weighInDay").value(false));

        // A bedtime after midnight is late, not early
        send(put("/api/health/days/2026-12-14"), "{\"water\":10,\"sleep\":\"00:30\",\"wake\":\"06:30\"}")
                .andExpect(jsonPath("$.met.sleep").value(false))
                .andExpect(jsonPath("$.met.wake").value(true))
                .andExpect(jsonPath("$.met.water").value(true))
                .andExpect(jsonPath("$.log.calories").isEmpty());

        // A typo gets a clear message
        send(put("/api/health/days/2026-12-14"), "{\"protein\":18000}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Protein intake must be between 0 and 1000"));
        send(put("/api/health/days/2026-12-14"), "{\"wake\":\"half six\"}")
                .andExpect(status().isBadRequest());

        mvc.perform(delete("/api/health/days/2026-12-14"))
                .andExpect(jsonPath("$.log.water").value(0))
                .andExpect(jsonPath("$.log.sleep").isEmpty());
    }

    @Test
    void newTargetsStartTodayAndPastDaysKeepTheirs() throws Exception {
        send(put("/api/health/targets"), """
                {"waterGlasses":8,"glassMl":300,"wakeBy":"06:00","sleepBy":"22:30","caloriesMax":1700,"proteinMin":80,
                 "stepsMin":10000,"weighInDay":"SUNDAY","goalWeight":58,"hidden":["CALORIES"]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.waterGlasses").value(8));

        mvc.perform(get("/api/health/targets"))
                .andExpect(jsonPath("$.glassMl").value(300))
                .andExpect(jsonPath("$.hidden[0]").value("CALORIES"));
        mvc.perform(get("/api/health/days/2026-12-16"))
                .andExpect(jsonPath("$.targets.stepsMin").value(10000))
                .andExpect(jsonPath("$.targets.weighInDay").value("SUNDAY"));
        // Yesterday still has the old (default) targets
        mvc.perform(get("/api/health/days/2026-12-14"))
                .andExpect(jsonPath("$.targets.waterGlasses").value(10));

        send(put("/api/health/targets"), """
                {"waterGlasses":0,"glassMl":250,"wakeBy":"06:30","sleepBy":"23:00","caloriesMax":1800,"proteinMin":90,
                 "stepsMin":8000,"weighInDay":"SATURDAY"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Water glasses a day must be between 1 and 20"));
    }
}
