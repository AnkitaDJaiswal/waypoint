package app.waypoint;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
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
 * In plain words: checks the My Health page end to end with made-up sample data: weekly habits and their streaks,
 * goals that count by quarterly milestones with part credit, the monthly check-in feeding a weight goal, the Coming
 * Up list, the monthly review counting once, the Year in Pixels, and the shared order of habits.
 */
@SpringBootTest
@AutoConfigureMockMvc
class MyHealthApiTests {

    /** "Today" is Thursday 18 February 2027. */
    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2027-02-18T08:00:00Z"), ZoneOffset.UTC);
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

    private String body(ResultActions r) throws Exception {
        return r.andReturn().getResponse().getContentAsString();
    }

    private long healthAreaId() throws Exception {
        List<Number> ids = JsonPath.read(body(mvc.perform(get("/api/life-areas"))), "$[?(@.name=='Health')].id");
        return ids.get(0).longValue();
    }

    /** Adds a routine to January's list (February carries it over) and returns its id. */
    private long routine(String name) throws Exception {
        String page = body(send(post("/api/routines/2027-01"), "{\"name\":\"" + name + "\"}"));
        List<Number> ids = JsonPath.read(page, "$.routines[?(@.name=='" + name + "')].id");
        return ids.get(0).longValue();
    }

    private void tick(long routineId, LocalDate day) throws Exception {
        send(put("/api/routines/item/" + routineId + "/checks/" + day), "{\"done\":true}").andExpect(status().isNoContent());
    }

    private long goal(String json) throws Exception {
        String created = body(send(post("/api/goals"), json).andExpect(status().isCreated()));
        return ((Number) JsonPath.read(created, "$.summary.id")).longValue();
    }

    private void quarters(long goalId, double... targets) throws Exception {
        String[] ends = {"2027-03-31", "2027-06-30", "2027-09-30", "2027-12-31"};
        for (int q = 0; q < 4; q++) {
            send(post("/api/goals/" + goalId + "/milestones"), """
                    {"title":"Q%d","targetDate":"%s","targetValue":%s}""".formatted(q + 1, ends[q], targets[q]))
                    .andExpect(status().isCreated());
        }
    }

    @Test
    void weeklyHabitsMilestoneGoalsCheckinReviewAndPixels() throws Exception {
        long area = healthAreaId();
        long strength = routine("Strength workout");
        long walk = routine("Walk");
        long read = routine("Read 10 pages"); // not a health habit: must keep its place when habits are reordered
        mvc.perform(get("/api/routines/2027-02")).andExpect(status().isOk()); // February carries January's list

        // Strength is "3 times a week"; Walk is daily; both show on My Health
        send(put("/api/health/habits/" + strength), "{\"onHealth\":true,\"per\":\"WEEK\",\"times\":3}")
                .andExpect(status().isNoContent());
        send(put("/api/health/habits/" + walk), "{\"onHealth\":true,\"per\":\"DAY\"}").andExpect(status().isNoContent());
        send(put("/api/health/habits/" + walk), "{\"onHealth\":true,\"per\":\"WEEK\",\"times\":9}")
                .andExpect(status().isBadRequest()); // a week has only 7 days

        // 27 workouts in January, none in early February, 3 this week (Mon 15 to Wed 17 Feb): 30 in total
        for (LocalDate d = LocalDate.of(2027, 1, 1); !d.isAfter(LocalDate.of(2027, 1, 27)); d = d.plusDays(1)) {
            tick(strength, d);
        }
        for (int day = 15; day <= 17; day++) {
            tick(strength, LocalDate.of(2027, 2, day));
        }
        tick(walk, LocalDate.of(2027, 2, 17));

        // A count goal fed by the routine, with 4 quarterly milestones (39 / 78 / 117 / 156)
        long workouts = goal("""
                {"lifeAreaId":%d,"year":2027,"title":"Do 156 strength workouts","startValue":0,"targetValue":156,
                 "progressBy":"MILESTONES","source":"ROUTINE","sourceRoutineId":%d}""".formatted(area, strength));
        quarters(workouts, 39, 78, 117, 156);
        // A weight goal fed by the check-in (80 kg down to 72 kg)
        long weight = goal("""
                {"lifeAreaId":%d,"year":2027,"title":"Reach 72 kg","metricUnit":"kg","startValue":80,"targetValue":72,
                 "progressBy":"MILESTONES","source":"WEIGHT"}""".formatted(area));
        quarters(weight, 78, 76, 74, 72);
        long reviews = goal("""
                {"lifeAreaId":%d,"year":2027,"title":"Do 12 monthly health reviews","startValue":0,"targetValue":12,
                 "source":"REVIEWS"}""".formatted(area));

        // Part credit: 30 of 39 by the end of Q1 = 0.77 of 25% = 19%; Q1 is not met (and never marked met)
        mvc.perform(get("/api/goals/" + workouts))
                .andExpect(jsonPath("$.summary.currentValue").value(30.0))
                .andExpect(jsonPath("$.summary.percent").value(19))
                .andExpect(jsonPath("$.summary.milestonesDone").value(0))
                .andExpect(jsonPath("$.milestones[0].met").value(false))
                .andExpect(jsonPath("$.milestones[0].credit").value(30.0 / 39))
                .andExpect(jsonPath("$.summary.pace").value("AHEAD")); // 13% of the year has gone by

        // Monthly check-in: 77 kg feeds the weight goal (Q1 met at 78, Q2 half way to 76)
        send(put("/api/health/checkins/2027-02-01"), "{\"weightKg\":77,\"waistCm\":90}").andExpect(status().isNoContent());
        send(put("/api/health/checkins/2027-01-01"), "{\"weightKg\":80,\"waistCm\":94}").andExpect(status().isNoContent());
        send(put("/api/health/checkins/2027-02-01"), "{\"weightKg\":77,\"waistCm\":90}").andExpect(status().isNoContent());
        mvc.perform(get("/api/goals/" + weight))
                .andExpect(jsonPath("$.summary.currentValue").value(77.0))
                .andExpect(jsonPath("$.summary.percent").value(38))
                .andExpect(jsonPath("$.milestones[0].met").value(true))
                .andExpect(jsonPath("$.milestones[1].credit").value(0.5));

        // This Month: habits with week counts, target and streak; weight and waist cards with their change
        mvc.perform(get("/api/health/month/2027-02"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.habits.length()").value(2))
                .andExpect(jsonPath("$.habits[0].name").value("Strength workout"))
                .andExpect(jsonPath("$.habits[0].per").value("WEEK"))
                .andExpect(jsonPath("$.habits[0].monthDone").value(3))
                .andExpect(jsonPath("$.habits[0].monthTarget").value(12))
                .andExpect(jsonPath("$.habits[0].soFarTarget").value(8))
                .andExpect(jsonPath("$.habits[0].weeks[?(@.monday=='2027-02-15')].met").value(true))
                .andExpect(jsonPath("$.habits[0].streak").value(1))
                .andExpect(jsonPath("$.habits[0].streakUnit").value("weeks"))
                .andExpect(jsonPath("$.habits[1].streak").value(1))
                .andExpect(jsonPath("$.summary.weight.value").value(77))
                .andExpect(jsonPath("$.summary.weight.change").value(-3))
                .andExpect(jsonPath("$.summary.waist.change").value(-4))
                .andExpect(jsonPath("$.weight.plan.length()").value(5))
                .andExpect(jsonPath("$.review.month").value("2027-01"))
                .andExpect(jsonPath("$.review.saved").value(false));

        // Health Goals tab: the 3 goals in order, milestones met counted
        mvc.perform(get("/api/health/goals/2027"))
                .andExpect(jsonPath("$.goals.length()").value(3))
                .andExpect(jsonPath("$.goals[0].title").value("Do 156 strength workouts"))
                .andExpect(jsonPath("$.milestonesMet").value(1))
                .andExpect(jsonPath("$.milestonesTotal").value(8))
                .andExpect(jsonPath("$.next.title").value("Q1"));
        send(put("/api/health/goals/order"), "{\"year\":2027,\"ids\":[%d,%d,%d]}".formatted(reviews, weight, workouts))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/health/goals/2027")).andExpect(jsonPath("$.goals[0].title").value("Do 12 monthly health reviews"));

        // The review counts once, however many times it is saved
        mvc.perform(get("/api/health/review/2027-01"))
                .andExpect(jsonPath("$.habits.best.name").value("Strength workout"))
                .andExpect(jsonPath("$.numbers.weight.change").value(-3))
                .andExpect(jsonPath("$.saved").value(false));
        send(put("/api/health/review/2027-01"), "{\"notes\":\"Good start\",\"nextTargets\":\"Walk 2,500 steps\"}")
                .andExpect(status().isNoContent());
        send(put("/api/health/review/2027-01"), "{\"notes\":\"Good start!\",\"nextTargets\":\"Walk 2,500 steps\"}")
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/goals/" + reviews)).andExpect(jsonPath("$.summary.currentValue").value(1.0));
        mvc.perform(get("/api/health/review/2027-01")).andExpect(jsonPath("$.notes").value("Good start!"));
        mvc.perform(get("/api/health/month/2027-02")).andExpect(jsonPath("$.review.saved").value(true));

        // Year in Pixels: one habit of two on 1 January (level 2), both on 17 February (level 4)
        mvc.perform(get("/api/health/pixels/2027"))
                .andExpect(jsonPath("$.days.length()").value(365))
                .andExpect(jsonPath("$.days[0].level").value(2))
                .andExpect(jsonPath("$.days[47].level").value(4))
                .andExpect(jsonPath("$.days[60].future").value(true))
                .andExpect(jsonPath("$.activeDays").value(30))
                .andExpect(jsonPath("$.bestRun").value(27))
                .andExpect(jsonPath("$.perfectDays").value(1));

        // Reordering the habits keeps the other routine in its place on the full list (shared with Today)
        send(put("/api/health/habits/order"), "{\"month\":\"2027-02\",\"ids\":[%d,%d]}".formatted(walk, strength))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.routines[0].id").value(walk))
                .andExpect(jsonPath("$.routines[1].id").value(strength))
                .andExpect(jsonPath("$.routines[2].id").value(read));
    }

    @Test
    void comingUpItemsMoveToTheirNextDateWhenDone() throws Exception {
        send(post("/api/health/coming-up"), """
                {"title":"Salon visit","dueDay":"2027-02-20","repeat":"DAYS","repeatN":30}""").andExpect(status().isCreated());
        send(post("/api/health/coming-up"), """
                {"title":"Book a check-up","dueDay":"2027-02-16"}""").andExpect(status().isCreated());
        String page = body(mvc.perform(get("/api/health/month/2027-02")));
        List<Number> salon = JsonPath.read(page, "$.comingUp[?(@.title=='Salon visit')].id");
        List<Number> checkup = JsonPath.read(page, "$.comingUp[?(@.title=='Book a check-up')].id");
        mvc.perform(get("/api/health/month/2027-02"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Salon visit')].when").value("In 2 days"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Book a check-up')].when").value("2 days late"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Salon visit')].repeatText").value("Every 30 days"));

        // Done today (18 Feb): every 30 days counts from today; a one-time item leaves the list
        mvc.perform(post("/api/health/coming-up/" + salon.get(0) + "/done")).andExpect(status().isNoContent());
        mvc.perform(post("/api/health/coming-up/" + checkup.get(0) + "/done")).andExpect(status().isNoContent());
        mvc.perform(get("/api/health/month/2027-02"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Salon visit')].dueDay").value("2027-03-20"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Salon visit')].lastDone").value("2027-02-18"))
                .andExpect(jsonPath("$.comingUp[?(@.title=='Book a check-up')]").isEmpty());

        // A test result shows on the summary card
        send(post("/api/health/tests"), "{\"day\":\"2027-02-10\",\"name\":\"Vitamin D\",\"value\":32,\"unit\":\"ng/mL\"}")
                .andExpect(status().isCreated());
        mvc.perform(get("/api/health/month/2027-02")).andExpect(jsonPath("$.summary.latestTest.name").value("Vitamin D"));
    }
}
