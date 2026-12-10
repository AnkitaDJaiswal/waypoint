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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Undo and redo work for any change, step by step, and a new change clears redo. */
@SpringBootTest
@AutoConfigureMockMvc
class HistoryApiTests {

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
    void undoAndRedoAnyChange() throws Exception {
        mvc.perform(get("/api/history")).andExpect(jsonPath("$.canUndo").value(false)).andExpect(jsonPath("$.canRedo").value(false));
        mvc.perform(post("/api/history/undo")).andExpect(status().isBadRequest());

        String body = send(post("/api/tasks"), "{\"title\":\"Pay rent\",\"plannedDate\":\"2027-03-02\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();
        send(patch("/api/tasks/" + id), "{\"title\":\"Pay March rent\"}").andExpect(status().isOk());
        send(put("/api/days/2027-03-02/priorities"), "{\"taskIds\":[" + id + "]}").andExpect(status().isOk());
        mvc.perform(get("/api/history")).andExpect(jsonPath("$.undoLabel").value("Change priorities"));

        // Undo the priority, then the rename
        mvc.perform(post("/api/history/undo")).andExpect(jsonPath("$.canRedo").value(true))
                .andExpect(jsonPath("$.undoLabel").value("Change task"));
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.priorities", hasSize(0)));
        mvc.perform(post("/api/history/undo"));
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.tasks[0].title").value("Pay rent"));

        // Redo the rename
        mvc.perform(post("/api/history/redo")).andExpect(jsonPath("$.redoLabel").value("Change priorities"));
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.tasks[0].title").value("Pay March rent"));

        // Deleting and undoing brings the same task back, with the same id
        mvc.perform(delete("/api/tasks/" + id)).andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/history")).andExpect(jsonPath("$.canRedo").value(false)); // a new change clears redo
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.tasks", hasSize(0)));
        mvc.perform(post("/api/history/undo"));
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.tasks[0].id").value(id));

        // Undo the very first change: the task disappears again
        mvc.perform(post("/api/history/undo"));
        mvc.perform(post("/api/history/undo"));
        mvc.perform(get("/api/days/2027-03-02")).andExpect(jsonPath("$.tasks", hasSize(0)));
        mvc.perform(get("/api/history")).andExpect(jsonPath("$.canUndo").value(false));
    }

    @Test
    void readingAndFailedChangesAreNotSteps() throws Exception {
        mvc.perform(get("/api/history")).andReturn();
        int before = steps();
        send(patch("/api/tasks/999999"), "{\"title\":\"Nope\"}").andExpect(status().isNotFound());
        mvc.perform(get("/api/routines/2027-03")).andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(steps()).isEqualTo(before);
    }

    @Autowired
    org.springframework.jdbc.core.JdbcTemplate jdbc;

    private int steps() {
        return jdbc.queryForObject("select count(*) from undo_step", Integer.class);
    }
}
