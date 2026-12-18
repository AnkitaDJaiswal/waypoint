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
 * tasks still open from earlier months with "Bring All", the numbered Backlog Tasks List, carrying last week's
 * unfinished tasks, the Month at a Glance calendar and task tags.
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
    void tasksStillOpenFromEarlierMonthsCanBeBroughtIn() throws Exception {
        long priority = task("{\"title\":\"Call the bank\",\"plannedDate\":\"2026-12-28\"}");
        long other = task("{\"title\":\"Water plants\",\"planMonth\":\"2026-11\"}");
        long done = task("{\"title\":\"Pay rent\",\"plannedDate\":\"2026-12-29\"}");
        long cancelled = task("{\"title\":\"Old idea\",\"planMonth\":\"2026-12\"}");
        long thisMonth = task("{\"title\":\"Book train\",\"planMonth\":\"2027-01\"}");
        send(put("/api/days/2026-12-28/priorities"), "{\"taskIds\":[" + priority + "]}").andExpect(status().isOk());
        send(patch("/api/tasks/" + done), "{\"status\":\"DONE\"}").andExpect(status().isOk());
        send(patch("/api/tasks/" + cancelled), "{\"status\":\"DROPPED\"}").andExpect(status().isOk());

        // Every task still to do from an earlier month (a top 3 one or not), but not done, cancelled or this month's
        mvc.perform(get("/api/months/2027-01"))
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + priority + ")]").exists())
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + other + ")]").exists())
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + done + ")]").doesNotExist())
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + cancelled + ")]").doesNotExist())
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + thisMonth + ")]").doesNotExist());
        // A month that is already over doesn't list them
        mvc.perform(get("/api/months/2026-12")).andExpect(jsonPath("$.fromEarlierMonths", hasSize(0)));

        String body = mvc.perform(post("/api/months/2027-01/bring-unfinished"))
                .andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + priority + ")]").doesNotExist())
                .andExpect(jsonPath("$.list[?(@.id == " + other + ")]").exists())
                .andReturn().getResponse().getContentAsString();
        // Brought tasks join the END of the list, after the month's own tasks (like new lines in a notebook)
        List<Number> order = JsonPath.read(body, "$.list[*].id");
        List<Long> ids = order.stream().map(Number::longValue).toList();
        assert ids.indexOf(other) > ids.indexOf(thisMonth) : "brought task should come after " + thisMonth + ": " + ids;

        // One Undo puts them back where they were
        mvc.perform(post("/api/history/undo")).andExpect(status().isOk());
        mvc.perform(get("/api/months/2027-01")).andExpect(jsonPath("$.fromEarlierMonths[?(@.id == " + other + ")]").exists());
    }

    @Test
    void theBacklogListKeepsCancelledTasksInTheirPlace() throws Exception {
        long first = task("{\"title\":\"Order muslin cloth\",\"planMonth\":\"2027-09\"}");
        long second = task("{\"title\":\"Agentic AI training\",\"planMonth\":\"2027-09\"}");
        long third = task("{\"title\":\"Buy a new notebook\",\"planMonth\":\"2027-09\"}");
        send(patch("/api/tasks/" + second), "{\"status\":\"DROPPED\"}").andExpect(status().isOk());

        mvc.perform(get("/api/months/2027-09"))
                .andExpect(jsonPath("$.list[*].id", contains((int) first, (int) second, (int) third)))
                .andExpect(jsonPath("$.list[1].status").value("DROPPED"))
                // The old "tasks" list (used for progress) still leaves cancelled tasks out
                .andExpect(jsonPath("$.tasks[?(@.id == " + second + ")]").doesNotExist());
    }

    @Test
    void everyTaskInAWeekIsOnItsMonthsBacklogList() throws Exception {
        long planned = task("{\"title\":\"Increase my SIP\",\"planMonth\":\"2027-10\"}");
        long onADay = task("{\"title\":\"Meal plan\",\"plannedDate\":\"2027-10-14\"}");
        send(post("/api/tasks/" + planned + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W41\"}").andExpect(status().isOk());
        send(put("/api/weeks/2027-W41/priorities"), "{\"taskIds\":[" + planned + "," + onADay + "]}").andExpect(status().isOk());

        mvc.perform(get("/api/months/2027-10"))
                .andExpect(jsonPath("$.list[?(@.id == " + planned + ")].plannedWeek").value("2027-W41"))
                .andExpect(jsonPath("$.list[?(@.id == " + onADay + ")].plannedWeek").value("2027-W41"));
    }

    @Test
    void lastWeeksUnfinishedTasksAreCarriedOrLeftOnlyWhenAsked() throws Exception {
        // "Today" is Tuesday 19 January 2027, in 2027-W03
        long top = task("{\"title\":\"Study HLD\",\"planMonth\":\"2027-01\"}");
        long other = task("{\"title\":\"Register for Stepathon\",\"planMonth\":\"2027-01\"}");
        long finished = task("{\"title\":\"Buy a new notebook\",\"planMonth\":\"2027-01\"}");
        for (long t : List.of(top, other, finished)) {
            send(post("/api/tasks/" + t + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W02\"}").andExpect(status().isOk());
        }
        send(put("/api/weeks/2027-W02/priorities"), "{\"taskIds\":[" + top + "]}").andExpect(status().isOk());
        send(patch("/api/tasks/" + finished), "{\"status\":\"DONE\"}").andExpect(status().isOk());

        // They wait in the red box; nothing has moved by itself
        mvc.perform(get("/api/months/2027-01"))
                .andExpect(jsonPath("$.notFinishedEarlierWeeks[?(@.id == " + top + ")]").exists())
                .andExpect(jsonPath("$.notFinishedEarlierWeeks[?(@.id == " + other + ")]").exists())
                .andExpect(jsonPath("$.notFinishedEarlierWeeks[?(@.id == " + finished + ")]").doesNotExist())
                .andExpect(jsonPath("$.list[?(@.id == " + top + ")].plannedWeek").value("2027-W02"));

        // Carry: both join this week, the Top 5 one stays in the Top 5, and the old week remembers where they went
        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"CARRY\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.notFinishedEarlierWeeks", hasSize(0)))
                .andExpect(jsonPath("$.list[?(@.id == " + other + ")].plannedWeek").value("2027-W03"))
                .andExpect(jsonPath("$.weekTopFive['2027-W03'][?(@ == " + top + ")]").exists())
                .andExpect(jsonPath("$.weekTopFive['2027-W03'][?(@ == " + other + ")]").doesNotExist())
                .andExpect(jsonPath("$.carries[?(@.taskId == " + top + " && @.fromWeek == '2027-W02')].toWeek").value("2027-W03"));

        // One Undo puts them back in last week; then "Leave in Backlog" takes them out of any week
        mvc.perform(post("/api/history/undo")).andExpect(status().isOk());
        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"LEAVE\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.list[?(@.id == " + top + ")].plannedWeek").value(org.hamcrest.Matchers.contains((Object) null)))
                .andExpect(jsonPath("$.carries[?(@.taskId == " + other + ")].toWeek").value(org.hamcrest.Matchers.contains((Object) null)));

        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"SOMETHING\"}").andExpect(status().is4xxClientError());
    }

    @Test
    void oneUnfinishedTaskCanBeCarriedOrLeftOnItsOwn() throws Exception {
        // "Today" is Tuesday 19 January 2027, in 2027-W03
        long top = task("{\"title\":\"Study HLD\",\"planMonth\":\"2027-01\"}");
        long other = task("{\"title\":\"Register for Stepathon\",\"planMonth\":\"2027-01\"}");
        long third = task("{\"title\":\"Order muslin cloth\",\"planMonth\":\"2027-01\"}");
        for (long t : List.of(top, other, third)) {
            send(post("/api/tasks/" + t + "/schedule"), "{\"to\":\"WEEK\",\"week\":\"2027-W02\"}").andExpect(status().isOk());
        }
        send(put("/api/weeks/2027-W02/priorities"), "{\"taskIds\":[" + top + "]}").andExpect(status().isOk());

        // Carry only the Top 5 one: it stays Top 5, the others keep waiting in the red list
        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"CARRY\",\"taskId\":" + top + "}").andExpect(status().isOk())
                .andExpect(jsonPath("$.notFinishedEarlierWeeks", hasSize(2)))
                .andExpect(jsonPath("$.weekTopFive['2027-W03'][?(@ == " + top + ")]").exists())
                .andExpect(jsonPath("$.carries[?(@.taskId == " + top + ")].toWeek").value(org.hamcrest.Matchers.contains("2027-W03")));

        // Leave only one in the backlog: it leaves its week, the last one still waits
        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"LEAVE\",\"taskId\":" + other + "}").andExpect(status().isOk())
                .andExpect(jsonPath("$.notFinishedEarlierWeeks", hasSize(1)))
                .andExpect(jsonPath("$.notFinishedEarlierWeeks[0].id").value((int) third))
                .andExpect(jsonPath("$.list[?(@.id == " + other + ")].plannedWeek").value(org.hamcrest.Matchers.contains((Object) null)));

        // A task that is not waiting in the list is refused
        send(post("/api/weeks/2027-W03/unfinished"), "{\"action\":\"CARRY\",\"taskId\":" + top + "}").andExpect(status().is4xxClientError());
    }

    @Test
    void onlyTasksFromTheBacklogListCanBePlacedInAWeekTopFiveOrOthers() throws Exception {
        String week = "2027-W32";
        List<Long> ids = new java.util.ArrayList<>();
        for (int i = 1; i <= 6; i++) {
            ids.add(task("{\"title\":\"August task " + i + "\",\"planMonth\":\"2027-08\"}"));
        }
        // Five go into the Top 5; the sixth finds it full and joins the week as an Other Important Task
        for (int i = 0; i < 5; i++) {
            send(post("/api/weeks/" + week + "/place"), "{\"taskId\":" + ids.get(i) + ",\"section\":\"TOP_FIVE\"}")
                    .andExpect(status().isOk()).andExpect(jsonPath("$.topFiveWasFull").value(false));
        }
        send(post("/api/weeks/" + week + "/place"), "{\"taskId\":" + ids.get(5) + ",\"section\":\"TOP_FIVE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topFiveWasFull").value(true))
                .andExpect(jsonPath("$.month.weekTopFive['" + week + "']", hasSize(5)))
                .andExpect(jsonPath("$.month.weekBoxes[?(@.week == '" + week + "')].others[0]").value(contains(ids.get(5).intValue())));

        // Moving a Top 5 task down to Other Important Tasks frees a place
        send(post("/api/weeks/" + week + "/place"), "{\"taskId\":" + ids.get(0) + ",\"section\":\"OTHER\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month.weekTopFive['" + week + "']", hasSize(4)))
                .andExpect(jsonPath("$.month.weekBoxes[?(@.week == '" + week + "')].total").value(contains(6)));

        // A cancelled task can't be planned
        long cancelled = task("{\"title\":\"Not needed\",\"planMonth\":\"2027-08\"}");
        send(patch("/api/tasks/" + cancelled), "{\"status\":\"DROPPED\"}").andExpect(status().isOk());
        send(post("/api/weeks/" + week + "/place"), "{\"taskId\":" + cancelled + "}").andExpect(status().is4xxClientError());
    }

    @Test
    void theBacklogListCountsEachStatusAndWeekBoxesKnowTheirTime() throws Exception {
        long done = task("{\"title\":\"Done one\",\"planMonth\":\"2028-02\"}");
        long going = task("{\"title\":\"Going one\",\"planMonth\":\"2028-02\"}");
        long gone = task("{\"title\":\"Cancelled one\",\"planMonth\":\"2028-02\"}");
        task("{\"title\":\"To do one\",\"planMonth\":\"2028-02\"}");
        send(patch("/api/tasks/" + done), "{\"status\":\"DONE\"}").andExpect(status().isOk());
        send(patch("/api/tasks/" + going), "{\"status\":\"IN_PROGRESS\"}").andExpect(status().isOk());
        send(patch("/api/tasks/" + gone), "{\"status\":\"DROPPED\"}").andExpect(status().isOk());

        mvc.perform(get("/api/months/2028-02"))
                .andExpect(jsonPath("$.listCounts.all").value(4))
                .andExpect(jsonPath("$.listCounts.toDo").value(1))
                .andExpect(jsonPath("$.listCounts.inProgress").value(1))
                .andExpect(jsonPath("$.listCounts.done").value(1))
                .andExpect(jsonPath("$.listCounts.cancelled").value(1))
                .andExpect(jsonPath("$.listCounts.planned").value(0))
                .andExpect(jsonPath("$.listCounts.active").value(3))
                // The Goal Setting tab's Month Progress card is counted on the server too
                .andExpect(jsonPath("$.progress.done").value(1))
                .andExpect(jsonPath("$.progress.total").value(3))
                .andExpect(jsonPath("$.progress.percent").value(33))
                .andExpect(jsonPath("$.progress.notPlanned").value(2))
                .andExpect(jsonPath("$.progress.daysInMonth").value(29))
                .andExpect(jsonPath("$.progress.daysLeft").doesNotExist());

        // "Today" is in 2027-W03: the week before is past, the week after is next
        mvc.perform(get("/api/months/2027-01"))
                .andExpect(jsonPath("$.startWeek").value("2027-W03"))
                .andExpect(jsonPath("$.progress.daysLeft").value(13))
                .andExpect(jsonPath("$.weekBoxes[?(@.week == '2027-W02')].when").value(contains("PAST")))
                .andExpect(jsonPath("$.weekBoxes[?(@.week == '2027-W03')].when").value(contains("THIS")))
                .andExpect(jsonPath("$.weekBoxes[?(@.week == '2027-W04')].when").value(contains("NEXT")));
    }

    @Test
    void aNewPriorityOnADayAlsoJoinsTheBacklogList() throws Exception {
        task("{\"title\":\"November list task\",\"planMonth\":\"2027-11\"}");
        String body = send(post("/api/days/2027-11-10/priorities/new"), "{\"title\":\"Call the bank\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month").value("2027-11"))
                .andExpect(jsonPath("$.day.priorities", hasSize(1)))
                .andReturn().getResponse().getContentAsString();
        long created = id(body, "$.task.id");
        int number = JsonPath.read(body, "$.listNumber");

        // It sits at the end of November's list, with the number the screen showed
        String month = mvc.perform(get("/api/months/2027-11")).andReturn().getResponse().getContentAsString();
        List<Number> listIds = JsonPath.read(month, "$.list[*].id");
        assert listIds.get(number - 1).longValue() == created : "the new priority has the number it was given";
        mvc.perform(get("/api/days/2027-11-10"))
                .andExpect(jsonPath("$.listNumbers['" + created + "']").value(number));

        // A full Top 3 refuses a fourth
        send(post("/api/days/2027-11-10/priorities/new"), "{\"title\":\"Second\"}").andExpect(status().isOk());
        send(post("/api/days/2027-11-10/priorities/new"), "{\"title\":\"Third\"}").andExpect(status().isOk());
        send(post("/api/days/2027-11-10/priorities/new"), "{\"title\":\"Fourth\"}").andExpect(status().is4xxClientError());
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
