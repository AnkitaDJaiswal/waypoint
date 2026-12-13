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
 * The Month Planner page: month rating and note, top 3 goals with steps (own or linked to a milestone),
 * unfinished priorities from earlier months with "Bring All", the Month at a Glance calendar and task tags.
 * Each test uses its own month so they don't see each other's data.
 */
@SpringBootTest
@AutoConfigureMockMvc
class MonthPlannerApiTests {

    /** "Today" is Tuesday 19 January 2027 in these tests. */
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

    private static long id(String body, String path) {
        return ((Number) JsonPath.read(body, path)).longValue();
    }

    private long task(String json) throws Exception {
        return id(send(post("/api/tasks"), json).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    private long areaId(String name) throws Exception {
        String body = mvc.perform(get("/api/life-areas")).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(body, "$[?(@.name=='" + name + "')].id");
        return ids.getFirst().longValue();
    }

    @Test
    void monthsCanBeRatedWithANote() throws Exception {
        send(put("/api/months/2027-01/rating"), "{\"stars\":4}").andExpect(jsonPath("$.rating").value(4));
        send(put("/api/months/2027-01/note"), "{\"text\":\"  Strong start  \"}").andExpect(jsonPath("$.note").value("Strong start"));
        mvc.perform(get("/api/months/2027-01")).andExpect(jsonPath("$.rating").value(4)).andExpect(jsonPath("$.note").value("Strong start"));
        send(put("/api/months/2027-01/rating"), "{\"stars\":null}").andExpect(jsonPath("$.rating").doesNotExist());
        send(put("/api/months/2027-01/rating"), "{\"stars\":6}").andExpect(status().isBadRequest());
        // A past month can still be rated; a month ahead can't yet
        send(put("/api/months/2026-12/rating"), "{\"stars\":3}").andExpect(status().isOk());
        send(put("/api/months/2027-02/rating"), "{\"stars\":3}").andExpect(status().isBadRequest());
        send(put("/api/months/2027-02/note"), "{\"text\":\"Hello\"}").andExpect(status().isBadRequest());
    }

    @Test
    void ownGoalsHaveOrderedStepsInTheBacklog() throws Exception {
        String m = "/api/months/2027-03/goals";
        send(post(m), "{\"title\":\"Run 40 km this month\"}").andExpect(status().isOk());
        send(post(m), "{\"title\":\"Finish Spring course\"}").andExpect(status().isOk());
        String body = send(post(m), "{\"title\":\"Save 500\"}").andExpect(jsonPath("$", hasSize(3)))
                .andReturn().getResponse().getContentAsString();
        send(post(m), "{\"title\":\"A fourth goal\"}").andExpect(status().isBadRequest());
        send(post(m), "{\"title\":\"  \"}").andExpect(status().isBadRequest());

        long run = id(body, "$[0].id");
        long course = id(body, "$[1].id");
        long save = id(body, "$[2].id");
        send(put(m + "/order"), "{\"ids\":[" + save + "," + run + "," + course + "]}")
                .andExpect(jsonPath("$[*].title", contains("Save 500", "Run 40 km this month", "Finish Spring course")))
                .andExpect(jsonPath("$[0].position").value(1));

        send(post("/api/month-goals/" + run + "/steps"), "{\"title\":\"Run 10 km\"}").andExpect(status().isOk());
        String steps = send(post("/api/month-goals/" + run + "/steps"), "{\"title\":\"Run 15 km\"}")
                .andExpect(jsonPath("$[1].total").value(2)).andReturn().getResponse().getContentAsString();
        long first = id(steps, "$[1].steps[0].id");
        long second = id(steps, "$[1].steps[1].id");

        // Steps sit in the month's backlog like any other task
        mvc.perform(get("/api/months/2027-03"))
                .andExpect(jsonPath("$.tasks[?(@.id == " + first + ")]").exists())
                .andExpect(jsonPath("$.goals", hasSize(3)));

        send(put("/api/month-goals/" + run + "/steps/order"), "{\"ids\":[" + second + "," + first + "]}")
                .andExpect(jsonPath("$[1].steps[*].id", contains((int) second, (int) first)));
        send(patch("/api/tasks/" + first), "{\"status\":\"DONE\"}").andExpect(status().isOk());
        mvc.perform(get(m)).andExpect(jsonPath("$[1].done").value(1)).andExpect(jsonPath("$[1].total").value(2));

        send(put("/api/month-goals/" + run), "{\"title\":\"Run 50 km\"}").andExpect(jsonPath("$[1].title").value("Run 50 km"));

        // Removing a goal keeps its steps as ordinary backlog tasks and renumbers the rest
        mvc.perform(delete("/api/month-goals/" + save)).andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].position").value(1));
        mvc.perform(delete("/api/month-goals/" + run)).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/api/months/2027-03")).andExpect(jsonPath("$.tasks[?(@.id == " + second + ")].monthGoalId").value(
                org.hamcrest.Matchers.contains((Object) null)));
    }

    @Test
    void aGoalCanBeAMilestoneOfAnAnnualGoal() throws Exception {
        String goal = send(post("/api/goals"), """
                {"lifeAreaId": %d, "year": 2027, "title": "Learn German", "description": "B1 by December",
                 "metricUnit": "lessons", "startValue": 0, "targetValue": 100, "deadline": "2027-12-31"}
                """.formatted(areaId("Career"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long goalId = id(goal, "$.summary.id");
        long milestone = id(send(post("/api/goals/" + goalId + "/milestones"), "{\"title\":\"Finish A1\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        long existing = task("{\"title\":\"Lesson 1\",\"milestoneId\":" + milestone + ",\"planMonth\":\"2027-04\"}");

        mvc.perform(get("/api/annual-goals/open-milestones?year=2027"))
                .andExpect(jsonPath("$[?(@.id == " + goalId + ")].openMilestones[0].title").value(contains("Finish A1")));

        String m = "/api/months/2027-04/goals";
        String body = send(post(m), "{\"milestoneId\":" + milestone + "}")
                .andExpect(jsonPath("$[0].title").value("Finish A1"))
                .andExpect(jsonPath("$[0].annualGoalTitle").value("Learn German"))
                .andExpect(jsonPath("$[0].steps[0].id").value((int) existing))
                .andReturn().getResponse().getContentAsString();
        send(post(m), "{\"milestoneId\":" + milestone + "}").andExpect(status().isBadRequest());
        long linked = id(body, "$[0].id");

        // A new step is a task of the milestone itself (no copies), so the Annual Goals page sees it too
        send(post("/api/month-goals/" + linked + "/steps"), "{\"title\":\"Lesson 2\"}").andExpect(jsonPath("$[0].total").value(2));
        mvc.perform(get("/api/tasks?milestoneIds=" + milestone)).andExpect(jsonPath("$", hasSize(2)));
        send(put("/api/month-goals/" + linked), "{\"title\":\"Other\"}").andExpect(status().isBadRequest());

        // Planned and done tasks of the milestone are part of the month too
        long planned = task("{\"title\":\"Lesson 3\",\"milestoneId\":" + milestone + ",\"planMonth\":\"2027-04\"}");
        send(post("/api/tasks/" + planned + "/schedule"), "{\"to\":\"DAY\",\"date\":\"2027-04-06\"}").andExpect(status().isOk());
        send(put("/api/days/2027-04-06/priorities"), "{\"taskIds\":[" + planned + "]}").andExpect(status().isOk());
        send(patch("/api/tasks/" + existing), "{\"status\":\"DONE\"}").andExpect(status().isOk());

        // Taking it off the month takes all its tasks out of the month (backlog, weeks, days, top 3),
        // but they stay under the milestone on the Annual Goals page
        mvc.perform(delete("/api/month-goals/" + linked)).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/tasks?milestoneIds=" + milestone)).andExpect(jsonPath("$", hasSize(3)));
        mvc.perform(get("/api/months/2027-04"))
                .andExpect(jsonPath("$.tasks[?(@.id == " + existing + ")]").doesNotExist())
                .andExpect(jsonPath("$.tasks[?(@.id == " + planned + ")]").doesNotExist());
        mvc.perform(get("/api/days/2027-04-06")).andExpect(jsonPath("$.tasks", hasSize(0))).andExpect(jsonPath("$.priorities", hasSize(0)));

        // Linking it again brings them back into the backlog
        send(post(m), "{\"milestoneId\":" + milestone + "}").andExpect(status().isOk());
        mvc.perform(get("/api/months/2027-04")).andExpect(jsonPath("$.tasks[?(@.id == " + existing + ")]").exists());
    }

    @Test
    void unfinishedPrioritiesFromEarlierMonthsCanBeBroughtIn() throws Exception {
        long late = task("{\"title\":\"Call the bank\",\"plannedDate\":\"2026-12-28\"}");
        long other = task("{\"title\":\"Water plants\",\"plannedDate\":\"2026-12-28\"}");
        long done = task("{\"title\":\"Pay rent\",\"plannedDate\":\"2026-12-29\"}");
        long thisMonth = task("{\"title\":\"Book train\",\"plannedDate\":\"2027-01-11\"}");
        send(put("/api/days/2026-12-28/priorities"), "{\"taskIds\":[" + late + "]}").andExpect(status().isOk());
        send(put("/api/days/2026-12-29/priorities"), "{\"taskIds\":[" + done + "]}").andExpect(status().isOk());
        send(put("/api/days/2027-01-11/priorities"), "{\"taskIds\":[" + thisMonth + "]}").andExpect(status().isOk());
        send(patch("/api/tasks/" + done), "{\"status\":\"DONE\"}").andExpect(status().isOk());

        // Only unfinished top 3 tasks from before this month, not other tasks, finished ones or this month's
        mvc.perform(get("/api/months/2027-01"))
                .andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + late + ")]").exists())
                .andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + other + ")]").doesNotExist())
                .andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + done + ")]").doesNotExist())
                .andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + thisMonth + ")]").doesNotExist());
        // A month that is already over doesn't list them
        mvc.perform(get("/api/months/2026-12")).andExpect(jsonPath("$.unfinishedPriorities", hasSize(0)));

        mvc.perform(post("/api/months/2027-01/bring-unfinished"))
                .andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + late + ")]").doesNotExist())
                .andExpect(jsonPath("$.tasks[?(@.id == " + late + ")]").exists());

        // One Undo puts it back where it was
        mvc.perform(post("/api/history/undo")).andExpect(status().isOk());
        mvc.perform(get("/api/months/2027-01")).andExpect(jsonPath("$.unfinishedPriorities[?(@.id == " + late + ")]").exists());
    }

    @Test
    void monthAtAGlanceListsTasksOfEveryWeek() throws Exception {
        long a = task("{\"title\":\"Dentist\",\"plannedDate\":\"2027-05-03\"}");
        long b = task("{\"title\":\"Tax forms\",\"planMonth\":\"2027-05\"}");
        send(post("/api/tasks/" + b + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W20\"}").andExpect(status().isOk());
        long unplanned = task("{\"title\":\"Someday\",\"planMonth\":\"2027-05\"}");
        mvc.perform(get("/api/months/2027-05/calendar"))
                .andExpect(jsonPath("$.weeks[0].week").value("2027-W18"))
                .andExpect(jsonPath("$.tasks[?(@.id == " + a + ")].plannedDate").value(contains("2027-05-03")))
                .andExpect(jsonPath("$.tasks[?(@.id == " + b + ")]").exists())
                .andExpect(jsonPath("$.tasks[?(@.id == " + unplanned + ")]").doesNotExist());
    }

    @Test
    void tasksCanBeTaggedWithALifeArea() throws Exception {
        long t = task("{\"title\":\"Yoga class\",\"planMonth\":\"2027-06\"}");
        long health = areaId("Health");
        send(put("/api/tasks/" + t + "/life-area"), "{\"lifeAreaId\":" + health + "}").andExpect(jsonPath("$.lifeAreaId").value((int) health));
        send(put("/api/tasks/" + t + "/life-area"), "{\"lifeAreaId\":null}").andExpect(jsonPath("$.lifeAreaId").doesNotExist());
        send(put("/api/tasks/" + t + "/life-area"), "{\"lifeAreaId\":99999}").andExpect(status().isNotFound());
    }

    @Test
    void plannedAndDoneTasksStayInTheMonthAndTopFiveIsListedPerWeek() throws Exception {
        long planned = task("{\"title\":\"Gym x3\",\"planMonth\":\"2027-07\"}");
        long done = task("{\"title\":\"Pay insurance\",\"planMonth\":\"2027-07\"}");
        long first = task("{\"title\":\"Finish report\",\"plannedDate\":\"2027-07-14\"}");
        send(post("/api/tasks/" + planned + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W28\"}").andExpect(status().isOk());
        send(patch("/api/tasks/" + done), "{\"status\":\"DONE\"}").andExpect(status().isOk());
        // The week's Top 5, in this order: the report first, then the gym
        send(put("/api/weeks/2027-W28/priorities"), "{\"taskIds\":[" + first + "," + planned + "]}").andExpect(status().isOk());

        // Planned into a week, ticked done, or a week priority: all still belong to the month's list
        mvc.perform(get("/api/months/2027-07"))
                .andExpect(jsonPath("$.tasks[?(@.id == " + planned + ")].plannedWeek").value(contains("2027-W28")))
                .andExpect(jsonPath("$.tasks[?(@.id == " + done + ")].status").value(contains("DONE")))
                .andExpect(jsonPath("$.tasks[?(@.id == " + first + ")]").exists())
                // Each week lists its Top 5 in priority order
                .andExpect(jsonPath("$.weekTopFive['2027-W28']", contains((int) first, (int) planned)))
                .andExpect(jsonPath("$.weekTopFive['2027-W27']", hasSize(0)));

        // A task moved back to the backlog leaves its week's Top 5
        send(post("/api/tasks/" + planned + "/schedule"), "{\"to\":\"MONTH\",\"month\":\"2027-07\"}").andExpect(status().isOk());
        mvc.perform(get("/api/months/2027-07"))
                .andExpect(jsonPath("$.weekTopFive['2027-W28']", contains((int) first)));
    }
}
