package app.waypoint.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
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

/** Phase 4: the AI helpers only suggest, clean up what the model says, and fail politely. */
@SpringBootTest
@AutoConfigureMockMvc
class AiApiTests {

    /** A stand-in for the local model that returns whatever the test sets. */
    static class FakeModel implements LocalModel {
        boolean running = true;
        List<String> installed = List.of("qwen3.5:4b", "qwen3.5:2b");
        Object next;
        String lastModel;
        String lastUser;
        final List<String> calls = new ArrayList<>();

        @Override
        public Status status() {
            return new Status(running, running ? installed : List.of());
        }

        @Override
        public <T> T structured(String model, String system, String user, Class<T> type) {
            lastModel = model;
            lastUser = user;
            calls.add(type.getSimpleName());
            return type.cast(next);
        }

        @Override
        public String text(String model, String system, String user) {
            lastModel = model;
            lastUser = user;
            calls.add("text");
            return (String) next;
        }
    }

    @TestConfiguration
    static class Config {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2027-02-10T07:30:00Z"), ZoneOffset.UTC);
        }

        @Bean
        @Primary
        FakeModel fakeModel() {
            return new FakeModel();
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

    @Autowired
    FakeModel fake;

    @BeforeEach
    void reset() throws Exception {
        fake.running = true;
        fake.installed = List.of("qwen3.5:4b", "qwen3.5:2b");
        fake.calls.clear();
        send(put("/api/ai/settings"), "{\"enabled\":true,\"model\":\"qwen3.5:4b\"}").andExpect(status().isOk());
    }

    private ResultActions send(MockHttpServletRequestBuilder req, String json) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void statusAndSettings() throws Exception {
        mvc.perform(get("/api/ai/status"))
                .andExpect(jsonPath("$.ready").value(true))
                .andExpect(jsonPath("$.model").value("qwen3.5:4b"))
                .andExpect(jsonPath("$.recommended", hasSize(2)));

        send(put("/api/ai/settings"), "{\"model\":\"llama3.2:3b\"}")
                .andExpect(jsonPath("$.modelInstalled").value(false))
                .andExpect(jsonPath("$.ready").value(false));
        send(post("/api/ai/smart-goal"), "{\"idea\":\"run more\"}")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("llama3.2:3b")));

        send(put("/api/ai/settings"), "{\"enabled\":false,\"model\":\"qwen3.5:2b\"}")
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.ready").value(false));
        send(post("/api/ai/smart-goal"), "{\"idea\":\"run more\"}")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("turned off")));
        assertThat(fake.calls).isEmpty();

        send(put("/api/ai/settings"), "{\"enabled\":true}").andExpect(jsonPath("$.model").value("qwen3.5:2b"));
        fake.running = false;
        send(post("/api/ai/smart-goal"), "{\"idea\":\"run more\"}")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Ollama")));

        send(put("/api/ai/settings"), "{\"model\":\"bad model; rm -rf\"}").andExpect(status().isBadRequest());
    }

    @Test
    void smartGoalDraftIsCleanedUp() throws Exception {
        fake.next = new AiService.SmartGoalDraft("Run 500 km in 2027", "Three runs a week.", "km", null, 500.0,
                "not a date", List.of(new AiService.MilestoneDraft("First 100 km", "2027-04-30"),
                        new AiService.MilestoneDraft(" ", "2027-05-01"),
                        new AiService.MilestoneDraft("Half way", "June")),
                "Added a number and a date.");

        send(post("/api/ai/smart-goal"), "{\"idea\":\"I want to run more\",\"lifeAreaId\":1}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Run 500 km in 2027"))
                .andExpect(jsonPath("$.startValue").value(0.0))
                .andExpect(jsonPath("$.deadline").value("2027-12-31"))
                .andExpect(jsonPath("$.milestones", hasSize(2)))
                .andExpect(jsonPath("$.milestones[1].targetDate").value(nullValue()));
        assertThat(fake.lastUser).contains("Life area: Health").contains("I want to run more");
        assertThat(fake.lastModel).isEqualTo("qwen3.5:4b");

        send(post("/api/ai/smart-goal"), "{\"idea\":\"  \"}").andExpect(status().isBadRequest());
    }

    @Test
    void brainDumpSuggestionMapsToScreens() throws Exception {
        String entry = send(post("/api/braindump"), "{\"text\":\"need to book a dentist appointment\"}")
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(entry, "$.id")).longValue();

        fake.next = new AiService.BrainDumpAnswer("task", "Book dentist appointment", "health", "next_month", "It's one clear action.");
        mvc.perform(post("/api/ai/braindump/" + id))
                .andExpect(jsonPath("$.kind").value("TASK"))
                .andExpect(jsonPath("$.lifeAreaId").value(1))
                .andExpect(jsonPath("$.backlogMonth").value("2027-03"))
                .andExpect(jsonPath("$.plannedDate").value(nullValue()));

        fake.next = new AiService.BrainDumpAnswer("TASK", "Book dentist", "Hobbies", "whenever", "");
        mvc.perform(post("/api/ai/braindump/" + id))
                .andExpect(jsonPath("$.lifeAreaId").value(nullValue()))
                .andExpect(jsonPath("$.when").value("THIS_MONTH"))
                .andExpect(jsonPath("$.backlogMonth").value("2027-02"));

        fake.next = new AiService.BrainDumpAnswer("GOAL", "Get healthy teeth", "Health", "", "Bigger outcome.");
        mvc.perform(post("/api/ai/braindump/" + id))
                .andExpect(jsonPath("$.kind").value("GOAL"))
                .andExpect(jsonPath("$.backlogMonth").value(nullValue()));

        // Nothing was changed: the entry is still in the inbox until accepted on screen
        mvc.perform(get("/api/braindump?view=inbox")).andExpect(jsonPath("$[?(@.id == " + id + ")].status", contains("NEW")));
        mvc.perform(post("/api/ai/braindump/99999")).andExpect(status().isNotFound());
    }

    @Test
    void top3OnlyPicksRealCandidates() throws Exception {
        long a = task("{\"title\":\"Write report\",\"plannedDate\":\"2027-02-10\"}");
        long b = task("{\"title\":\"Call bank\",\"plannedDate\":\"2027-02-08\"}");
        long notTop = task("{\"title\":\"Water plants\",\"plannedDate\":\"2027-02-08\"}");
        send(put("/api/days/2027-02-08/priorities"), "{\"taskIds\":[" + b + "]}");
        long unplanned = task("{\"title\":\"Moved back\",\"plannedDate\":\"2027-02-10\"}");
        send(post("/api/tasks/" + unplanned + "/schedule"), "{\"to\":\"BACKLOG\"}");
        long far = task("{\"title\":\"Next month\",\"backlogMonth\":\"2027-03\"}");

        fake.next = new AiService.Top3Answer(List.of(new AiService.PickAnswer(b, "Slipping"),
                new AiService.PickAnswer(far, "Not a candidate"), new AiService.PickAnswer(b, "Duplicate"),
                new AiService.PickAnswer(a, "Due today")), "You can do this.");

        mvc.perform(post("/api/ai/top3/2027-02-10"))
                .andExpect(jsonPath("$.picks[*].taskId", contains((int) b, (int) a)))
                .andExpect(jsonPath("$.picks[0].title").value("Call bank"))
                .andExpect(jsonPath("$.note").value("You can do this."));
        assertThat(fake.lastUser).contains("Write report").contains("unfinished from 2027-02-08").doesNotContain("Next month").doesNotContain("Moved back").doesNotContain("Water plants");

        fake.calls.clear();
        mvc.perform(post("/api/ai/top3/2030-01-01")).andExpect(jsonPath("$.picks", hasSize(0)));
        assertThat(fake.calls).isEmpty();
    }

    @Test
    void explainTrendsSendsOnlyNumbers() throws Exception {
        fake.next = "  You finished more tasks than last week.  ";
        mvc.perform(post("/api/ai/explain?period=month"))
                .andExpect(jsonPath("$.text").value("You finished more tasks than last week."))
                .andExpect(jsonPath("$.period").value("month"));
        assertThat(fake.lastUser).contains("Feb").contains("tasks done");
        mvc.perform(post("/api/ai/explain?period=decade")).andExpect(status().isBadRequest());
    }

    @Test
    void visionDesignCoversEveryGoalAndSavesNothing() throws Exception {
        String goalJson = """
                {"lifeAreaId": 1, "year": 2034, "title": "%s", "description": "", "metricUnit": "km",
                 "startValue": 0, "targetValue": 10, "deadline": "2034-12-31"}""";
        send(post("/api/goals"), goalJson.formatted("Swim 10 km")).andExpect(status().isCreated());
        send(post("/api/goals"), goalJson.formatted("Walk 10 km")).andExpect(status().isCreated());
        mvc.perform(post("/api/ai/vision/2035")).andExpect(status().isBadRequest());

        fake.next = new AiService.VisionAnswer(" \"Calm and strong\" ", List.of(
                new AiService.VisionTileAnswer(2, "I walk every evening.", "quiet path at dusk"),
                new AiService.VisionTileAnswer(9, "ignored", "ignored")));
        mvc.perform(post("/api/ai/vision/2034"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("Calm and strong"))
                .andExpect(jsonPath("$.tiles", hasSize(2)))
                .andExpect(jsonPath("$.tiles[0].title").value("Swim 10 km"))
                .andExpect(jsonPath("$.tiles[0].affirmation").value(nullValue()))
                .andExpect(jsonPath("$.tiles[1].affirmation").value("I walk every evening."));
        assertThat(fake.lastUser).contains("1. [Health] Swim 10 km").contains("2. [Health] Walk 10 km");
        mvc.perform(get("/api/vision/2034")).andExpect(jsonPath("$.tiles", hasSize(0)));
    }

    private long task(String json) throws Exception {
        String body = send(post("/api/tasks"), json).andExpect(status().is2xxSuccessful()).andReturn().getResponse()
                .getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
