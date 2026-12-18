package app.waypoint;

import static org.hamcrest.Matchers.contains;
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
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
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
 * The Month Backlog tab (the list cut into Status or Week columns, numbers never change) and the Week Planning tab
 * (Week Top 5, numbered Other Important Tasks, the seven days with their three filters, and Pick From Backlog).
 * See docs/specs/2026-12-month-backlog-and-week-planning.md.
 */
@SpringBootTest
@AutoConfigureMockMvc
class MonthBacklogAndWeekPlanningTests {

    /** "Today" is Tuesday 19 January 2027 (week 2027-W03) in these tests. */
    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2027-01-19T08:00:00Z"), ZoneOffset.UTC);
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

    private long task(String title, String month) throws Exception {
        String body = send(post("/api/tasks"), "{\"title\":\"" + title + "\",\"planMonth\":\"" + month + "\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private void setStatus(long id, String status) throws Exception {
        send(patch("/api/tasks/" + id), "{\"status\":\"" + status + "\"}").andExpect(status().isOk());
    }

    @Test
    void backlogCutIntoStatusAndWeekColumnsKeepsListNumbers() throws Exception {
        String month = "2028-03";
        long a = task("Write report", month);
        long b = task("Fix bike", month);
        long c = task("Call bank", month);
        long d = task("Old idea", month);
        setStatus(b, "IN_PROGRESS");
        setStatus(c, "DONE");
        setStatus(d, "DROPPED");
        String week2 = "2028-W10"; // Week 2 of March 2028 (6 to 12 Mar)
        send(post("/api/weeks/" + week2 + "/place"), "{\"taskId\":" + b + ",\"section\":\"OTHER\"}").andExpect(status().isOk());

        // List Order: one column, the notebook itself
        mvc.perform(get("/api/months/" + month + "/backlog"))
                .andExpect(jsonPath("$.sort").value("LIST"))
                .andExpect(jsonPath("$.columns", hasSize(1)))
                .andExpect(jsonPath("$.columns[0].tasks[*].number", contains(1, 2, 3, 4)));

        // Status: four columns, each task with its own list number
        mvc.perform(get("/api/months/" + month + "/backlog?sort=status"))
                .andExpect(jsonPath("$.columns[*].title", contains("To Do", "In Progress", "Done", "Cancelled")))
                .andExpect(jsonPath("$.columns[0].tasks[0].number").value(1))
                .andExpect(jsonPath("$.columns[0].tasks[0].task.id").value(a))
                .andExpect(jsonPath("$.columns[1].tasks[0].number").value(2))
                .andExpect(jsonPath("$.columns[2].tasks[0].number").value(3))
                .andExpect(jsonPath("$.columns[3].tasks[0].number").value(4));

        // Week: a column for each week that holds tasks, then Not Planned Yet
        mvc.perform(get("/api/months/" + month + "/backlog?sort=WEEK"))
                .andExpect(jsonPath("$.columns[*].title", contains("Week 2", "Not Planned Yet")))
                .andExpect(jsonPath("$.columns[0].key").value(week2))
                .andExpect(jsonPath("$.columns[0].subtitle").value("6 Mar to 12 Mar"))
                .andExpect(jsonPath("$.columns[0].tasks[*].number", contains(2)))
                .andExpect(jsonPath("$.columns[1].tasks[*].number", contains(1, 3, 4)));

        mvc.perform(get("/api/months/" + month + "/backlog?sort=colour")).andExpect(status().is4xxClientError());
    }

    @Test
    void weekPlanShowsTopFiveOthersDaysAndWhatCanBePicked() throws Exception {
        String month = "2027-01";
        String week = "2027-W03"; // 18 to 24 Jan 2027; today is Tue 19 Jan
        List<Long> ids = new java.util.ArrayList<>();
        for (String title : List.of("Plan trip", "Read book", "Clean desk", "Learn Kafka", "Paint wall", "Fix tap",
                "Sort photos", "Old plan", "Finished one")) {
            ids.add(task(title, month));
        }
        setStatus(ids.get(7), "DROPPED");
        setStatus(ids.get(8), "DONE");

        // Pick From Backlog: six ticked at once into the Top 5; the sixth joins Other Important Tasks
        send(post("/api/weeks/" + week + "/place"), "{\"taskIds\":" + ids.subList(0, 6) + ",\"section\":\"TOP_FIVE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topFiveWasFull").value(true));
        send(post("/api/weeks/" + week + "/place"), "{\"taskIds\":[],\"section\":\"OTHER\"}").andExpect(status().is4xxClientError());

        // Two tasks get a day; one of them is the day's own Top 3, next to a new task made on Today
        send(post("/api/tasks/" + ids.get(0) + "/schedule"), "{\"to\":\"DAY\",\"date\":\"2027-01-19\"}").andExpect(status().isOk());
        send(post("/api/tasks/" + ids.get(5) + "/schedule"), "{\"to\":\"DAY\",\"date\":\"2027-01-19\"}").andExpect(status().isOk());
        send(put("/api/days/2027-01-19/priorities"), "{\"taskIds\":[" + ids.get(5) + "]}").andExpect(status().isOk());

        mvc.perform(get("/api/weeks/" + week + "/plan"))
                .andExpect(jsonPath("$.month").value(month))
                .andExpect(jsonPath("$.box.when").value("THIS"))
                .andExpect(jsonPath("$.topFive[*].id", contains(ids.subList(0, 5).stream().map(Long::intValue).toArray())))
                .andExpect(jsonPath("$.others[*].number", contains(1)))
                .andExpect(jsonPath("$.others[0].task.id").value(ids.get(5)))
                .andExpect(jsonPath("$.days", hasSize(7)))
                .andExpect(jsonPath("$.days[1].date").value("2027-01-19"))
                .andExpect(jsonPath("$.days[1].today").value(true))
                .andExpect(jsonPath("$.days[1].all", hasSize(2)))
                .andExpect(jsonPath("$.days[1].weekTopFive[*].id", contains(ids.get(0).intValue())))
                .andExpect(jsonPath("$.days[1].dayTopThree[*].id", contains(ids.get(5).intValue())))
                .andExpect(jsonPath("$.days[0].all", hasSize(0)))
                .andExpect(jsonPath("$.noDay").value(4))
                // Only "Sort photos" (list number 7) still needs a week: cancelled and done ones are not offered
                .andExpect(jsonPath("$.pickable[*].number", contains(7)))
                .andExpect(jsonPath("$.pickable[0].task.id").value(ids.get(6)));

        mvc.perform(get("/api/weeks/2027-W99/plan")).andExpect(status().is4xxClientError());
    }
}
