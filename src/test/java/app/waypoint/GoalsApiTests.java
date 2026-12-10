package app.waypoint;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Phase 1 acceptance: enter a goal, break it into milestones and tasks, and see progress update. */
@SpringBootTest
@AutoConfigureMockMvc
class GoalsApiTests {

    @TempDir
    static Path dataDir;

    @DynamicPropertySource
    static void dataFolder(DynamicPropertyRegistry registry) {
        registry.add("waypoint.data-dir", () -> dataDir.toString());
    }

    @Autowired
    MockMvc mvc;

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req, String json)
            throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long healthAreaId() throws Exception {
        String body = mvc.perform(get("/api/life-areas")).andReturn().getResponse().getContentAsString();
        java.util.List<Number> ids = JsonPath.read(body, "$[?(@.name=='Health')].id");
        return ids.get(0).longValue();
    }

    private long createGoal(int year, String title, double start, Double target) throws Exception {
        String json = """
                {"lifeAreaId": %d, "year": %d, "title": "%s", "description": "SMART text",
                 "metricUnit": "km", "startValue": %s, "targetValue": %s, "deadline": "%d-12-31"}
                """.formatted(healthAreaId(), year, title, start, target, year);
        String body = send(post("/api/goals"), json).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.summary.id")).longValue();
    }

    @Test
    void goalLifecycleWithMilestonesTasksAndProgress() throws Exception {
        long goalId = createGoal(2027, "Run 500 km", 0, 500.0);

        // Milestones
        String m1 = send(post("/api/goals/" + goalId + "/milestones"), "{\"title\":\"First 100 km\",\"targetDate\":\"2027-03-31\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long m1Id = ((Number) JsonPath.read(m1, "$.id")).longValue();
        send(post("/api/goals/" + goalId + "/milestones"), "{\"title\":\"Half marathon\"}").andExpect(status().isCreated());

        // Step tasks under the first milestone
        String t1 = send(post("/api/tasks"), "{\"title\":\"Buy running shoes\",\"milestoneId\":" + m1Id + ",\"backlogMonth\":\"2027-01\"}")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.backlogMonth").value("2027-01"))
                .andReturn().getResponse().getContentAsString();
        long t1Id = ((Number) JsonPath.read(t1, "$.id")).longValue();
        send(patch("/api/tasks/" + t1Id), "{\"status\":\"DONE\"}").andExpect(jsonPath("$.status").value("DONE"))
                .andExpect(jsonPath("$.doneDate").isNotEmpty());
        mvc.perform(get("/api/tasks").param("milestoneIds", String.valueOf(m1Id))).andExpect(jsonPath("$", hasSize(1)));

        // Progress: 5 km + 7.5 km = 12.5 km of 500 = 3%
        send(post("/api/goals/" + goalId + "/progress"), "{\"date\":\"2027-01-05\",\"kind\":\"ADD\",\"amount\":5}")
                .andExpect(status().isCreated());
        send(post("/api/goals/" + goalId + "/progress"), "{\"date\":\"2027-01-06\",\"kind\":\"ADD\",\"amount\":7.5}")
                .andExpect(jsonPath("$.summary.currentValue").value(12.5))
                .andExpect(jsonPath("$.summary.percent").value(3))
                .andExpect(jsonPath("$.progress[1].totalAfter").value(12.5));

        // Milestone done shows in summary
        send(post("/api/milestones/" + m1Id + "/done"), "{\"done\":true}").andExpect(jsonPath("$.done").value(true));
        mvc.perform(get("/api/goals").param("year", "2027"))
                .andExpect(jsonPath("$[0].milestonesDone").value(1))
                .andExpect(jsonPath("$[0].milestonesTotal").value(2));

        // Deleting the milestone removes its tasks too
        mvc.perform(delete("/api/milestones/" + m1Id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/tasks").param("milestoneIds", String.valueOf(m1Id))).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void abandonNeedsReasonAndKeepsGoalVisible() throws Exception {
        long goalId = createGoal(2028, "Learn Spanish", 0, null);
        send(post("/api/goals/" + goalId + "/abandon"), "{\"reason\":\"\"}").andExpect(status().isBadRequest());
        send(post("/api/goals/" + goalId + "/abandon"), "{\"reason\":\"Switched to German\"}")
                .andExpect(jsonPath("$.summary.status").value("ABANDONED"))
                .andExpect(jsonPath("$.summary.abandonReason").value("Switched to German"))
                .andExpect(jsonPath("$.summary.percent").doesNotExist());
        mvc.perform(get("/api/goals").param("year", "2028")).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(post("/api/goals/" + goalId + "/reopen")).andExpect(jsonPath("$.summary.status").value("ACTIVE"));
    }

    @Test
    void editGoalAndRejectMissingTitle() throws Exception {
        long goalId = createGoal(2029, "Save money", 0, 1000.0);
        String bad = "{\"lifeAreaId\": " + healthAreaId() + ", \"year\": 2029, \"title\": \"\"}";
        send(put("/api/goals/" + goalId), bad).andExpect(status().isBadRequest());
        String good = "{\"lifeAreaId\": " + healthAreaId() + ", \"year\": 2029, \"title\": \"Save 2000\", \"targetValue\": 2000}";
        send(put("/api/goals/" + goalId), good).andExpect(jsonPath("$.summary.title").value("Save 2000"))
                .andExpect(jsonPath("$.summary.targetValue").value(2000.0));
        mvc.perform(get("/api/goals/years")).andExpect(jsonPath("$[?(@ == 2029)]").exists());
    }

    @Test
    void lifeAreasCanBeAddedRenamedAndArchivedButNotDeletedWithGoals() throws Exception {
        String created = send(post("/api/life-areas"), "{\"name\":\"Learning\",\"color\":\"#7c3aed\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();
        send(post("/api/life-areas"), "{\"name\":\"learning\"}").andExpect(status().isBadRequest());
        send(patch("/api/life-areas/" + id), "{\"name\":\"Self-learning\",\"archived\":true}")
                .andExpect(jsonPath("$.name").value("Self-learning")).andExpect(jsonPath("$.archived").value(true));
        mvc.perform(delete("/api/life-areas/" + id)).andExpect(status().isNoContent());

        createGoal(2030, "Run", 0, 10.0);
        mvc.perform(delete("/api/life-areas/" + healthAreaId())).andExpect(status().isBadRequest());
    }
}
