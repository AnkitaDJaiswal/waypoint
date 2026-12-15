package app.waypoint;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipInputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Phase 3 acceptance: routines carry over and tick, trends match the ticks, export restores. */
@SpringBootTest
@AutoConfigureMockMvc
class RoutinesAndInsightsTests {

    /** "Today" is Wednesday 10 February 2027 in these tests. */
    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2027-02-10T07:30:00Z"), ZoneOffset.UTC);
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

    private long routineId(String body, String name) {
        java.util.List<Number> ids = JsonPath.read(body, "$.routines[?(@.name == '" + name + "')].id");
        return ids.get(0).longValue();
    }

    private void tick(long id, String day) throws Exception {
        send(put("/api/routines/item/" + id + "/checks/" + day), "{\"done\":true}").andExpect(status().isNoContent());
    }

    @Test
    void routinesCarryOverTickAndFeedTrends() throws Exception {
        // January: two routines, counted from 1 Jan because "today" is already in February
        send(post("/api/routines/2026-12"), "{\"name\":\"Old habit\"}").andExpect(status().isCreated());
        String jan = send(post("/api/routines/2027-01"), "{\"name\":\"Meditate\"}")
                .andExpect(jsonPath("$.carriedFrom").value("2026-12"))
                .andReturn().getResponse().getContentAsString();
        jan = send(post("/api/routines/2027-01"), "{\"name\":\"Read 20 pages\"}")
                .andReturn().getResponse().getContentAsString();
        long meditate = routineId(jan, "Meditate");
        long read = routineId(jan, "Read 20 pages");
        long old = routineId(jan, "Old habit");
        mvc.perform(delete("/api/routines/2027-01/" + old)).andExpect(jsonPath("$.routines", hasSize(2)));
        for (int d = 1; d <= 31; d++) {
            tick(meditate, "2027-01-%02d".formatted(d));
        }
        for (int d = 1; d <= 15; d++) {
            tick(read, "2027-01-%02d".formatted(d));
        }
        mvc.perform(get("/api/routines/2027-01"))
                .andExpect(jsonPath("$.routines[0].rate").value(100))
                .andExpect(jsonPath("$.routines[1].done").value(15))
                .andExpect(jsonPath("$.rate").value(74)); // 46 of 62

        // February carries over January's list automatically; reorder and remove only affect February
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.carriedFrom").value("2027-01"))
                .andExpect(jsonPath("$.routines[*].name", contains("Meditate", "Read 20 pages")));
        send(put("/api/routines/2027-02/order"), "{\"routineIds\":[" + read + "," + meditate + "]}")
                .andExpect(jsonPath("$.routines[*].name", contains("Read 20 pages", "Meditate")));
        tick(meditate, "2027-02-09");
        send(put("/api/routines/item/" + meditate + "/checks/2027-02-11"), "{\"done\":true}").andExpect(status().isBadRequest());
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.routines[1].possible").value(10)); // 1 to 10 Feb

        // Added mid-month still counts from the 1st (ticks are often filled in later), and earlier days can be ticked
        String feb = send(post("/api/routines/2027-02"), "{\"name\":\"Stretch\"}").andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(feb, "$.routines[2].addedOn")).isEqualTo("2027-02-10");
        assertThat((Integer) JsonPath.read(feb, "$.routines[2].possible")).isEqualTo(10);
        long stretch = ((Number) JsonPath.read(feb, "$.routines[2].id")).longValue();
        tick(stretch, "2027-02-02");
        mvc.perform(get("/api/routines/2027-02")).andExpect(jsonPath("$.routines[2].done").value(1));
        send(patch("/api/routines/item/" + read), "{\"name\":\"Read 25 pages\"}").andExpect(status().isNoContent());
        mvc.perform(get("/api/routines/2027-01")).andExpect(jsonPath("$.routines[1].name").value("Read 25 pages"));

        // Monthly trend for January: 46 of 62 (Old habit was removed from January, so it does not count)
        mvc.perform(get("/api/insights/trends").param("period", "month").param("count", "3"))
                .andExpect(jsonPath("$.periods", hasSize(3)))
                .andExpect(jsonPath("$.periods[1].label").value("Jan 2027"))
                .andExpect(jsonPath("$.periods[1].routineDone").value(46))
                .andExpect(jsonPath("$.periods[1].routinePossible").value(62))
                .andExpect(jsonPath("$.periods[2].current").value(true));
        mvc.perform(get("/api/insights/trends").param("period", "quarter").param("count", "2"))
                .andExpect(jsonPath("$.periods[1].label").value("Q1 2027"));
        mvc.perform(get("/api/insights/trends").param("period", "fortnight")).andExpect(status().isBadRequest());

        // Streaks: days in a row ticked, across months, up to yesterday while today isn't ticked yet
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.routines[?(@.name == 'Meditate')].streak", contains(1)))
                .andExpect(jsonPath("$.routines[?(@.name == 'Read 25 pages')].streak", contains(0)));
        for (int d = 1; d <= 8; d++) {
            tick(meditate, "2027-02-%02d".formatted(d));
        }
        mvc.perform(get("/api/routines/2027-02")).andExpect(jsonPath("$.routines[?(@.name == 'Meditate')].streak", contains(40)));
        tick(meditate, "2027-02-10");
        mvc.perform(get("/api/routines/2027-02")).andExpect(jsonPath("$.routines[?(@.name == 'Meditate')].streak", contains(41)));
    }

    @Test
    void boardGroupsTheMonthsTasks() throws Exception {
        long a = ((Number) JsonPath.read(send(post("/api/tasks"), "{\"title\":\"A\",\"planMonth\":\"2027-03\"}")
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        long b = ((Number) JsonPath.read(send(post("/api/tasks"), "{\"title\":\"B\",\"planMonth\":\"2027-03\"}")
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        send(post("/api/tasks"), "{\"title\":\"C\",\"planMonth\":\"2027-03\"}");
        send(post("/api/tasks/" + a + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W10\"}");
        send(patch("/api/tasks/" + b), "{\"status\":\"DONE\"}");
        mvc.perform(get("/api/insights/board/2027-03"))
                .andExpect(jsonPath("$.toDo", hasSize(1)))
                .andExpect(jsonPath("$.planned[0].title").value("A"))
                .andExpect(jsonPath("$.done[0].title").value("B"));
    }

    @Test
    void exportContainsDatabaseAndReadableCopyAndCanBeStagedForRestore() throws Exception {
        send(post("/api/braindump"), "{\"text\":\"backup me\"}");
        byte[] zip = mvc.perform(get("/api/backup/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("waypoint-backup-2027-02-10.zip")))
                .andReturn().getResponse().getContentAsByteArray();
        Map<String, byte[]> files = new HashMap<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (var e = in.getNextEntry(); e != null; e = in.getNextEntry()) {
                files.put(e.getName(), in.readAllBytes());
            }
        }
        assertThat(files).containsKeys("waypoint.db", "data.json", "README.txt");
        assertThat(new String(files.get("data.json"), StandardCharsets.UTF_8)).contains("backup me", "\"life_area\"");
        assertThat(new String(files.get("waypoint.db"), 0, 15, StandardCharsets.US_ASCII)).isEqualTo("SQLite format 3");

        mvc.perform(multipart("/api/backup/restore").file(new MockMultipartFile("file", "x.zip", "application/zip", "nope".getBytes())))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/backup/restore").file(new MockMultipartFile("file", "b.zip", "application/zip", zip)))
                .andExpect(jsonPath("$.restartRequired").value(true));
        assertThat(Files.exists(dataDir.resolve("restore-pending.db"))).isTrue();
        mvc.perform(delete("/api/backup/restore")).andExpect(jsonPath("$.restartRequired").value(false));
    }
}
