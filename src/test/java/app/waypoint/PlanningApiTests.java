package app.waypoint;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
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

/** Phase 2 acceptance: backlog to week to day, priorities, nothing moves on its own, brain dump. */
@SpringBootTest
@AutoConfigureMockMvc
class PlanningApiTests {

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

    @Autowired
    org.springframework.jdbc.core.JdbcTemplate jdbc;

    private ResultActions send(MockHttpServletRequestBuilder req, String json) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long task(String json) throws Exception {
        String body = send(post("/api/tasks"), json).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private void move(long id, String json) throws Exception {
        send(post("/api/tasks/" + id + "/schedule"), json).andExpect(status().isOk());
    }

    @Test
    void backlogToWeekToDayWithPriorities() throws Exception {
        long a = task("{\"title\":\"Book dentist\",\"planMonth\":\"2027-01\"}");
        long b = task("{\"title\":\"Run 5 km\",\"planMonth\":\"2027-01\"}");
        long c = task("{\"title\":\"Read chapter 3\",\"planMonth\":\"2027-01\"}");

        mvc.perform(get("/api/months/2027-01"))
                .andExpect(jsonPath("$.weeks", hasSize(4)))
                .andExpect(jsonPath("$.weeks[0].week").value("2027-W01"))
                .andExpect(jsonPath("$.tasks[?(@.id == " + a + ")]").exists())
                .andExpect(jsonPath("$.tasks[?(@.id == " + c + ")]").exists());

        // Drag two tasks into this week, one onto today
        move(a, "{\"to\":\"WEEK\",\"week\":\"2027-W03\"}");
        move(b, "{\"to\":\"WEEK\",\"week\":\"2027-W03\"}");
        move(c, "{\"to\":\"DAY\",\"date\":\"2027-01-19\"}");
        mvc.perform(get("/api/weeks/2027-W03"))
                .andExpect(jsonPath("$.tasks[?(@.id in [" + a + "," + b + "," + c + "])]", hasSize(3)))
                .andExpect(jsonPath("$.week.start").value("2027-01-18"));

        // Week top 5 and day top 3
        send(put("/api/weeks/2027-W03/priorities"), "{\"taskIds\":[" + b + "," + a + "]}")
                .andExpect(jsonPath("$.priorities", contains((int) b, (int) a)));
        send(put("/api/weeks/2027-W03/priorities"), "{\"taskIds\":[1,2,3,4,5,6]}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-19/priorities"), "{\"taskIds\":[" + b + "]}")
                .andExpect(jsonPath("$.priorities", contains((int) b)))
                .andExpect(jsonPath("$.tasks[?(@.id in [" + b + "," + c + "])]", hasSize(2)))
                .andExpect(jsonPath("$.today").value(true))
                .andExpect(jsonPath("$.weekPriorities", hasSize(2)));

        // Sending a task back to the backlog takes it off the week, the day and their priorities
        move(b, "{\"to\":\"BACKLOG\"}");
        mvc.perform(get("/api/weeks/2027-W03")).andExpect(jsonPath("$.priorities", contains((int) a)));
        mvc.perform(get("/api/days/2027-01-19")).andExpect(jsonPath("$.priorities", hasSize(0)));
    }

    @Test
    void unfinishedTopThreeShowOnTheWeekNotOnToday() throws Exception {
        long late = task("{\"title\":\"Call the bank\",\"plannedDate\":\"2027-01-15\"}");
        long done = task("{\"title\":\"Pay rent\",\"plannedDate\":\"2027-01-15\"}");
        long started = task("{\"title\":\"Draft report\",\"plannedDate\":\"2027-01-15\"}");
        long other = task("{\"title\":\"Water plants\",\"plannedDate\":\"2027-01-15\"}");
        send(put("/api/days/2027-01-15/priorities"), "{\"taskIds\":[" + late + "," + done + "," + started + "]}")
                .andExpect(status().isOk());
        send(patch("/api/tasks/" + done), "{\"status\":\"DONE\"}").andExpect(status().isOk());
        send(patch("/api/tasks/" + started), "{\"status\":\"IN_PROGRESS\"}")
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // Still on the 15th, and today's page doesn't list them
        mvc.perform(get("/api/days/2027-01-15")).andExpect(jsonPath("$.tasks", hasSize(4)));
        mvc.perform(get("/api/days/2027-01-19")).andExpect(jsonPath("$.unfinishedEarlier").doesNotExist());

        // The current week lists only the unfinished top 3 tasks
        mvc.perform(get("/api/weeks/2027-W03"))
                .andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + late + ")]").exists())
                .andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + started + ")]").exists())
                .andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + done + ")]").doesNotExist())
                .andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + other + ")]").doesNotExist());
        // A later week shows them too; a week that is already over doesn't
        mvc.perform(get("/api/weeks/2027-W04")).andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + late + ")]").exists());
        mvc.perform(get("/api/weeks/2027-W02")).andExpect(jsonPath("$.unfinishedEarlier", hasSize(0)));

        move(late, "{\"to\":\"DAY\",\"date\":\"2027-01-19\"}");
        mvc.perform(get("/api/weeks/2027-W03"))
                .andExpect(jsonPath("$.unfinishedEarlier[?(@.id == " + late + ")]").doesNotExist())
                .andExpect(jsonPath("$.tasks[?(@.id == " + late + ")]").exists());
    }

    @Test
    void daysCanBeRatedOneToFiveStars() throws Exception {
        mvc.perform(get("/api/days/2027-01-18")).andExpect(jsonPath("$.rating").doesNotExist());
        send(put("/api/days/2027-01-18/rating"), "{\"stars\":4}").andExpect(jsonPath("$.rating").value(4));
        send(put("/api/days/2027-01-18/rating"), "{\"stars\":5}").andExpect(jsonPath("$.rating").value(5));
        mvc.perform(get("/api/days/2027-01-18")).andExpect(jsonPath("$.rating").value(5));
        mvc.perform(get("/api/days/2027-01-17")).andExpect(jsonPath("$.rating").doesNotExist());

        send(put("/api/days/2027-01-18/rating"), "{\"stars\":6}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-18/rating"), "{\"stars\":0}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-20/rating"), "{\"stars\":3}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-19/rating"), "{\"stars\":3}").andExpect(jsonPath("$.rating").value(3));

        // Clearing a rating
        send(put("/api/days/2027-01-18/rating"), "{\"stars\":null}").andExpect(jsonPath("$.rating").doesNotExist());
    }

    @Test
    void oneLineAboutTheDay() throws Exception {
        mvc.perform(get("/api/days/2027-01-19")).andExpect(jsonPath("$.note").doesNotExist());
        send(put("/api/days/2027-01-19/note"), "{\"text\":\"  Finished the report early.\\n Long walk.  \"}")
                .andExpect(jsonPath("$.note").value("Finished the report early. Long walk."));
        mvc.perform(get("/api/days/2027-01-19")).andExpect(jsonPath("$.note").value("Finished the report early. Long walk."));
        send(put("/api/days/2027-01-20/note"), "{\"text\":\"Not yet\"}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-19/note"), "{\"text\":\"" + "x".repeat(281) + "\"}").andExpect(status().isBadRequest());
        send(put("/api/days/2027-01-19/note"), "{\"text\":\"  \"}").andExpect(jsonPath("$.note").doesNotExist());
    }

    @Test
    void streakCountsDaysInARowWithChanges() throws Exception {
        for (String d : new String[] {"2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-17", "2027-01-18"}) {
            jdbc.update("insert into activity_day (day) values (?) on conflict (day) do nothing", d);
        }
        jdbc.update("delete from activity_day where day = '2027-01-19'");
        // Nothing changed today yet: the streak still counts up to yesterday
        mvc.perform(get("/api/system/streak"))
                .andExpect(jsonPath("$.current").value(2))
                .andExpect(jsonPath("$.best").value(5))
                .andExpect(jsonPath("$.activeToday").value(false));
        // Reading doesn't count; a change does
        mvc.perform(get("/api/days/2027-01-19")).andExpect(status().isOk());
        mvc.perform(get("/api/system/streak")).andExpect(jsonPath("$.activeToday").value(false));
        task("{\"title\":\"Anything\",\"plannedDate\":\"2027-01-19\"}");
        mvc.perform(get("/api/system/streak"))
                .andExpect(jsonPath("$.current").value(3))
                .andExpect(jsonPath("$.activeToday").value(true));
    }

    @Test
    void dayOrderFollowsDragging() throws Exception {
        long a = task("{\"title\":\"A\",\"plannedDate\":\"2027-01-21\"}");
        long b = task("{\"title\":\"B\",\"plannedDate\":\"2027-01-21\"}");
        long c = task("{\"title\":\"C\",\"plannedDate\":\"2027-01-21\"}");
        send(put("/api/days/2027-01-21/order"), "{\"taskIds\":[" + c + "," + a + "," + b + "]}")
                .andExpect(jsonPath("$.tasks[*].id", contains((int) c, (int) a, (int) b)));
        long d = task("{\"title\":\"D\",\"plannedDate\":\"2027-01-21\"}");
        mvc.perform(get("/api/days/2027-01-21")).andExpect(jsonPath("$.tasks[3].id").value((int) d));
        long elsewhere = task("{\"title\":\"E\",\"plannedDate\":\"2027-01-22\"}");
        send(put("/api/days/2027-01-21/order"), "{\"taskIds\":[" + elsewhere + "]}").andExpect(status().isBadRequest());
    }

    @Test
    void brainDumpBecomesTaskOrNote() throws Exception {
        String body = send(post("/api/braindump"), "{\"text\":\"I keep forgetting to call Mum on Sundays\"}")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("NEW"))
                .andExpect(jsonPath("$.createdAt").value("2027-01-19T08:00"))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();
        long noteId = ((Number) JsonPath.read(send(post("/api/braindump"), "{\"text\":\"Maybe learn pottery?\"}")
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        send(post("/api/braindump"), "{\"text\":\"  \"}").andExpect(status().isBadRequest());

        mvc.perform(get("/api/braindump/count")).andExpect(jsonPath("$.inbox").value(2));

        String converted = send(post("/api/braindump/" + id + "/to-task"), "{\"title\":\"Call Mum\",\"plannedDate\":\"2027-01-24\"}")
                .andExpect(jsonPath("$.status").value("TASK"))
                .andReturn().getResponse().getContentAsString();
        long taskId = ((Number) JsonPath.read(converted, "$.taskId")).longValue();
        mvc.perform(get("/api/days/2027-01-24")).andExpect(jsonPath("$.tasks[?(@.id == " + taskId + ")]").exists());

        mvc.perform(post("/api/braindump/" + noteId + "/note")).andExpect(jsonPath("$.status").value("NOTE"));
        mvc.perform(get("/api/braindump").param("view", "inbox")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/braindump").param("view", "notes")).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/api/braindump").param("view", "done")).andExpect(jsonPath("$", hasSize(1)));

        // The Today page lists what was written that day, whatever happened to it since
        mvc.perform(get("/api/braindump/day/2027-01-19"))
                .andExpect(jsonPath("$[*].text", contains("I keep forgetting to call Mum on Sundays", "Maybe learn pottery?")))
                .andExpect(jsonPath("$[*].status", contains("TASK", "NOTE")));
        mvc.perform(get("/api/braindump/day/2027-01-18")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void choosingPrioritiesMovesTasksAndKeepsListsTidy() throws Exception {
        long backlog = task("{\"title\":\"Plan trip\",\"planMonth\":\"2027-01\"}");
        long weekTask = task("{\"title\":\"Tidy desk\",\"planMonth\":\"2027-01\"}");

        // Picking a backlog task as a top 3 puts it on that day, in that week and month
        send(put("/api/days/2027-01-19/priorities"), "{\"taskIds\":[" + backlog + "]}")
                .andExpect(jsonPath("$.priorities", contains((int) backlog)));
        mvc.perform(get("/api/weeks/2027-W03")).andExpect(jsonPath("$.tasks[?(@.id == " + backlog + ")].plannedDate")
                .value(contains("2027-01-19")));

        // Taking it off the day keeps it in the week but takes it off the day's top 3
        move(backlog, "{\"to\":\"UNPLAN_DAY\"}");
        mvc.perform(get("/api/days/2027-01-19")).andExpect(jsonPath("$.priorities", hasSize(0)));
        mvc.perform(get("/api/weeks/2027-W03")).andExpect(jsonPath("$.tasks[?(@.id == " + backlog + ")]").exists());

        // Moving a week's top 5 task to the next week takes it off this week's top 5
        send(put("/api/weeks/2027-W03/priorities"), "{\"taskIds\":[" + weekTask + "]}")
                .andExpect(jsonPath("$.priorities", contains((int) weekTask)));
        move(weekTask, "{\"to\":\"WEEK\",\"week\":\"2027-W04\"}");
        mvc.perform(get("/api/weeks/2027-W03")).andExpect(jsonPath("$.priorities", hasSize(0)));
    }

    @Test
    void mistakesGetAClearMessage() throws Exception {
        long a = task("{\"title\":\"A\",\"planMonth\":\"2027-01\"}");
        send(put("/api/days/2027-01-19/priorities"), "{\"taskIds\":[1,2,3,4]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Pick at most 3 priorities for a day"));
        send(post("/api/tasks/" + a + "/schedule"), "{\"to\":\"YEAR\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unknown move: YEAR"));
        send(post("/api/tasks/" + a + "/schedule"), "{\"to\":\"DAY\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Pick a day"));
        send(post("/api/tasks/" + a + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W60\"}")
                .andExpect(status().isBadRequest());
        send(post("/api/tasks/999999/schedule"), "{\"to\":\"BACKLOG\"}")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Task 999999 not found"));
        mvc.perform(get("/api/months/January")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Month must look like 2027-01"));
        send(post("/api/tasks"), "{\"title\":\"B\",\"planMonth\":\"Jan\"}").andExpect(status().isBadRequest());
    }

    /**
     * Day-to-day activities live only on their day: the Today page lists them, the Month Planner and the week
     * view don't, they can't be a top 3 priority or go to the month list, and a task can switch to an activity
     * and back.
     */
    @Test
    void dayToDayActivitiesStayOnTheirDayAndOffTheMonthPlanner() throws Exception {
        long laundry = task("{\"title\":\"Laundry\",\"plannedDate\":\"2027-03-10\",\"kind\":\"ACTIVITY\"}");
        long report = task("{\"title\":\"Write report\",\"plannedDate\":\"2027-03-10\"}");

        mvc.perform(get("/api/days/2027-03-10"))
                .andExpect(jsonPath("$.tasks[*].kind", contains("ACTIVITY", "TASK")));
        mvc.perform(get("/api/months/2027-03"))
                .andExpect(jsonPath("$.tasks[*].title", contains("Write report")));
        mvc.perform(get("/api/weeks/2027-W10"))
                .andExpect(jsonPath("$.tasks[*].title", contains("Write report")));

        // Not a priority, and it can't leave its day for a week or the month list.
        send(put("/api/days/2027-03-10/priorities"), "{\"taskIds\":[" + laundry + "]}").andExpect(status().isBadRequest());
        send(post("/api/tasks/" + laundry + "/schedule"), "{\"to\":\"BACKLOG\"}").andExpect(status().isBadRequest());
        // It can still move to another day.
        move(laundry, "{\"to\":\"DAY\",\"date\":\"2027-03-11\"}");

        // A task in the top 3 that becomes an activity leaves the top 3 and the Month Planner.
        send(put("/api/days/2027-03-10/priorities"), "{\"taskIds\":[" + report + "]}").andExpect(status().isOk());
        send(patch("/api/tasks/" + report), "{\"kind\":\"ACTIVITY\"}").andExpect(jsonPath("$.kind").value("ACTIVITY"));
        mvc.perform(get("/api/days/2027-03-10")).andExpect(jsonPath("$.priorities", hasSize(0)));
        mvc.perform(get("/api/months/2027-03")).andExpect(jsonPath("$.tasks", hasSize(0)));

        // And back again: it shows on the Month Planner once more.
        send(patch("/api/tasks/" + report), "{\"kind\":\"TASK\"}").andExpect(status().isOk());
        mvc.perform(get("/api/months/2027-03")).andExpect(jsonPath("$.tasks[*].title", contains("Write report")));

        // A task with no day can't become an activity: an activity always sits on a day.
        long loose = task("{\"title\":\"Someday\",\"planMonth\":\"2027-03\"}");
        send(patch("/api/tasks/" + loose), "{\"kind\":\"ACTIVITY\"}").andExpect(status().isBadRequest());
    }

    /**
     * "Other" tasks not done on their day are offered for carrying forward later the same week, and once their
     * week is over they show as still pending in the week view. Nothing moves by itself, and top 3 tasks and
     * day-to-day activities are not part of these lists.
     */
    @Test
    void unfinishedOtherTasksCarryForwardThenShowAsPending() throws Exception {
        task("{\"title\":\"Sort old photos\",\"plannedDate\":\"2027-01-18\"}");
        task("{\"title\":\"Fix bike light\",\"plannedDate\":\"2027-01-12\"}");
        task("{\"title\":\"Water plants\",\"plannedDate\":\"2027-01-12\",\"kind\":\"ACTIVITY\"}");
        long top = task("{\"title\":\"Tax return\",\"plannedDate\":\"2027-01-12\"}");
        send(put("/api/days/2027-01-12/priorities"), "{\"taskIds\":[" + top + "]}").andExpect(status().isOk());

        // Today (Tue 19 Jan): Monday's unfinished task can be carried forward; last week's can't from here.
        mvc.perform(get("/api/days/2027-01-19"))
                .andExpect(jsonPath("$.carryForward[*].title", hasItem("Sort old photos")))
                .andExpect(jsonPath("$.carryForward[*].title", not(hasItem("Fix bike light"))));

        // This week's view lists last week's unfinished other task as still pending, but not the activity or top 3.
        mvc.perform(get("/api/weeks/2027-W03"))
                .andExpect(jsonPath("$.pendingFromEarlierWeeks[*].title", hasItem("Fix bike light")))
                .andExpect(jsonPath("$.pendingFromEarlierWeeks[*].title", not(hasItem("Water plants"))))
                .andExpect(jsonPath("$.pendingFromEarlierWeeks[*].title", not(hasItem("Tax return"))))
                .andExpect(jsonPath("$.pendingFromEarlierWeeks[*].title", not(hasItem("Sort old photos"))));
    }
}
