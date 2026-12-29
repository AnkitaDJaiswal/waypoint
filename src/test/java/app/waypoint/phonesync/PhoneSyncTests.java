package app.waypoint.phonesync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * In plain words: checks the Mac's side of iPhone Sync: who wins when both changed something, that a file is
 * brought in once, that it can be undone, and that nothing happens while it is off, for sample data, or for a
 * file from another version.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PhoneSyncTests {

    @TempDir
    static Path dir;

    @DynamicPropertySource
    static void folders(DynamicPropertyRegistry registry) {
        registry.add("waypoint.data-dir", () -> dir.resolve("data").toString());
        registry.add("waypoint.phone-sync-dir", () -> dir.resolve("Waypoint").toString());
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    JsonMapper json;
    @Autowired
    SyncStore store;
    @Autowired
    SyncMerge merge;

    @BeforeEach
    void startEmpty() throws Exception {
        for (String table : List.of("life_area", "routine_month_plan", "routine", "activity_day", "sync_stamp", "undo_log", "undo_step")) {
            jdbc.update("delete from " + table);
        }
        jdbc.update("delete from sync_state where k <> 'mode'");
        if (Files.isDirectory(dir.resolve("Waypoint"))) {
            try (var files = Files.list(dir.resolve("Waypoint"))) {
                for (Path f : files.toList()) {
                    Files.delete(f);
                }
            }
        }
    }

    @TestFactory
    List<DynamicTest> sharedCases() throws Exception {
        List<DynamicTest> tests = new ArrayList<>();
        for (JsonNode c : json.readTree(Files.readString(Path.of("shared-tests/sync.json"))).get("cases")) {
            tests.add(DynamicTest.dynamicTest(c.get("name").asString(), () -> {
                startEmpty();
                merge.bringIn(tables(c.get("here"))); // an empty database takes everything as it is
                assertThat(merge.bringIn(tables(c.get("file")))).isEqualTo(c.get("changes").asInt());
                assertThat(json.valueToTree(notEmpty(merge.export())).toString()).isEqualTo(c.get("after").toString());
                assertThat(merge.bringIn(tables(c.get("file")))).as("the same file again").isZero();
            }));
        }
        return tests;
    }

    private Map<String, SyncFile.Table> tables(JsonNode node) {
        Map<String, SyncFile.Table> out = new LinkedHashMap<>();
        node.propertyStream().forEach(e -> out.put(e.getKey(), json.treeToValue(e.getValue(), SyncFile.Table.class)));
        return out;
    }

    private static Map<String, SyncFile.Table> notEmpty(Map<String, SyncFile.Table> tables) {
        Map<String, SyncFile.Table> out = new LinkedHashMap<>(tables);
        out.values().removeIf(t -> t.rows().isEmpty() && t.deleted().isEmpty());
        return out;
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    /** A file as the iPhone would send it: this database's rows plus one new routine made on the phone. */
    private void iphoneSends(String name, int schema, boolean sample, String exportedAt) throws Exception {
        Map<String, SyncFile.Table> tables = new LinkedHashMap<>(merge.export());
        List<SyncFile.Row> rows = new ArrayList<>(tables.get("routine").rows());
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("id", -1);
        values.put("name", name);
        values.put("life_area_id", null);
        values.put("streak_pick", 0);
        values.put("on_health", 0);
        values.put("per_period", "DAY");
        values.put("times", 1);
        rows.add(new SyncFile.Row(exportedAt, values));
        tables.put("routine", new SyncFile.Table(rows, List.of()));
        Files.createDirectories(dir.resolve("Waypoint"));
        Files.writeString(dir.resolve("Waypoint/waypoint-from-iphone.json"), json.writeValueAsString(
                new SyncFile("waypoint-sync", 1, "iphone", sample, schema, exportedAt, tables)));
    }

    @Test
    void offUntilSwitchedOnThenBringsAFileInOnceAndCanUndoIt() throws Exception {
        send(post("/api/routines/2027-02"), "{\"name\":\"Walk\"}").andExpect(status().isCreated());
        iphoneSends("Read", store.schemaVersion(), false, "2999-01-01T00:00:00.000Z");

        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.on").value(false));
        assertThat(names()).containsExactly("Walk");
        assertThat(dir.resolve("Waypoint/waypoint-from-mac.json")).doesNotExist();

        send(put("/api/phone-sync"), "{\"on\":true}").andExpect(jsonPath("$.changes").value(1));
        assertThat(names()).containsExactly("Read", "Walk");
        // Every check says what it did, so "Sync Now" never looks dead
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.message").value("Up to date. Nothing new from the iPhone."));
        JsonNode sent = json.readTree(Files.readString(dir.resolve("Waypoint/waypoint-from-mac.json")));
        assertThat(sent.at("/tables/routine/rows")).hasSize(2);
        try (var copies = Files.list(dir.resolve("data/backups"))) {
            assertThat(copies.filter(f -> f.toString().contains("before-iphone-sync"))).isNotEmpty();
        }
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.changes").value(0));

        // One Undo takes the iPhone's changes out again, and checking again doesn't bring them back
        mvc.perform(get("/api/history")).andExpect(jsonPath("$.undoLabel").value("Bring in iPhone changes"));
        mvc.perform(post("/api/history/undo")).andExpect(status().isOk());
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.changes").value(0));
        assertThat(names()).containsExactly("Walk");
    }

    @Test
    void sampleDataAndOtherVersionsAreNeverBroughtIn() throws Exception {
        send(put("/api/phone-sync"), "{\"on\":true}")
                .andExpect(jsonPath("$.message").value("Your Mac's file is ready for the iPhone. No file from the iPhone yet."));
        iphoneSends("Sample", store.schemaVersion(), true, "2999-01-01T00:00:00.000Z");
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("sample data")));
        iphoneSends("Newer", store.schemaVersion() + 1, false, "2999-01-01T00:00:00.000Z");
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Update Waypoint on this Mac")));
        Files.writeString(dir.resolve("Waypoint/waypoint-from-iphone.json"), "{\"app\":\"way");
        mvc.perform(post("/api/phone-sync/check")).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("still be downloading")));
        assertThat(names()).isEmpty();
    }

    @Test
    void changesAreStampedAndAutomaticOnesAreWeak() throws Exception {
        String month = send(post("/api/routines/2027-02"), "{\"name\":\"Walk\"}").andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(month, "$.routines[0].id");
        send(put("/api/routines/item/" + id + "/checks/2020-01-01"), "{\"done\":true}").andExpect(status().isBadRequest());
        mvc.perform(get("/api/routines/2027-03")).andExpect(status().isOk()); // copies February's list
        assertThat(stamp("[" + id + ",\"2027-02\"]")).startsWith("20").endsWith("Z");
        assertThat(stamp("[" + id + ",\"2027-03\"]")).isEmpty();
        // Saving the same order changes nothing, so it gets no new time
        String before = stamp("[" + id + ",\"2027-02\"]");
        send(put("/api/routines/2027-02/order"), "{\"routineIds\":[" + id + "]}").andExpect(status().isOk());
        assertThat(stamp("[" + id + ",\"2027-02\"]")).isEqualTo(before);
        // A real change gets one, even after an automatic start
        send(put("/api/routines/2027-03/" + id + "/rest-weekdays"), "{\"weekdays\":[\"SUNDAY\"]}").andExpect(status().isOk());
        assertThat(stamp("[" + id + ",\"2027-03\"]")).endsWith("Z");
    }

    private String stamp(String key) {
        return jdbc.queryForObject("select at from sync_stamp where tbl = 'routine_month' and key = ?", String.class, key);
    }

    private List<String> names() {
        return jdbc.queryForList("select name from routine order by name", String.class);
    }
}
