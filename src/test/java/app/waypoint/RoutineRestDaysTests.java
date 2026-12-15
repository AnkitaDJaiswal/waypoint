package app.waypoint;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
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
 * In plain words: checks the Daily Routines page's counting. Rest days (days a routine doesn't apply) are
 * left out of the row, the month, the streak and the Dashboard, unless ticked anyway (then they count as
 * done); weekly rest days carry
 * over to next month; rows can be reordered by drag.
 */
@SpringBootTest
@AutoConfigureMockMvc
class RoutineRestDaysTests {

    /** "Today" is Wednesday 10 February 2027. January 2027 starts on a Friday and has 10 weekend days. */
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

    private ResultActions tick(long id, String day) throws Exception {
        return send(put("/api/routines/item/" + id + "/checks/" + day), "{\"done\":true}");
    }

    @Test
    void restDaysAreLeftOutUnlessTickedAndCarryOver() throws Exception {
        String jan = send(post("/api/routines/2027-01"), "{\"name\":\"Office laptop\"}")
                .andReturn().getResponse().getContentAsString();
        long laptop = ((Number) JsonPath.read(jan, "$.routines[0].id")).longValue();

        // Weekends off: January has 31 days, 10 of them Saturdays or Sundays, so 21 count
        send(put("/api/routines/2027-01/" + laptop + "/rest-weekdays"), "{\"weekdays\":[\"SUNDAY\",\"SATURDAY\"]}")
                .andExpect(jsonPath("$.routines[0].restWeekdays", contains("SATURDAY", "SUNDAY")))
                .andExpect(jsonPath("$.routines[0].restDays", hasSize(10)))
                .andExpect(jsonPath("$.routines[0].eligible").value(21))
                .andExpect(jsonPath("$.eligible").value(21));

        // Ticked Mon 25 to Fri 29 Jan: 5 of 21
        for (int d = 25; d <= 29; d++) {
            tick(laptop, "2027-01-%02d".formatted(d)).andExpect(status().isNoContent());
        }
        mvc.perform(get("/api/routines/2027-01"))
                .andExpect(jsonPath("$.routines[0].done").value(5))
                .andExpect(jsonPath("$.routines[0].possible").value(21))
                .andExpect(jsonPath("$.routines[0].monthRate").value(24));

        // February starts with January's list AND its weekend rest days
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.carriedFrom").value("2027-01"))
                .andExpect(jsonPath("$.routines[0].restWeekdays", contains("SATURDAY", "SUNDAY")))
                .andExpect(jsonPath("$.routines[0].eligible").value(20));
        for (String day : new String[] {"01", "02", "03", "04", "05", "08", "09"}) {
            tick(laptop, "2027-02-" + day).andExpect(status().isNoContent());
        }
        // So far: 7 of the 8 weekdays up to today. Whole month: 7 of 20. Last month ended at 24%.
        // Streak: 9, 8, (weekend), 5 to 1, (weekend), 29 to 25 Jan = 12; the weekends neither add nor break it
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.routines[0].done").value(7))
                .andExpect(jsonPath("$.routines[0].possible").value(8))
                .andExpect(jsonPath("$.routines[0].rate").value(88))
                .andExpect(jsonPath("$.routines[0].monthRate").value(35))
                .andExpect(jsonPath("$.routines[0].previousRate").value(24))
                .andExpect(jsonPath("$.previousRate").value(24))
                .andExpect(jsonPath("$.routines[0].streak").value(12));

        // A single rest day (right-click): an unticked 10 Feb (today) no longer counts
        send(put("/api/routines/item/" + laptop + "/rest-days/2027-02-10"), "{\"rest\":true}")
                .andExpect(jsonPath("$.routines[0].done").value(7))
                .andExpect(jsonPath("$.routines[0].possible").value(7))
                .andExpect(jsonPath("$.routines[0].eligible").value(19));
        // The server also scores each day, for Today and the Month Planner dots: Sunday 7 Feb, laptop rests
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.dayCounts", hasSize(28)))
                .andExpect(jsonPath("$.dayCounts[6].counted").value(0))
                .andExpect(jsonPath("$.dayCounts[6].restingIds[0]").value(laptop))
                .andExpect(jsonPath("$.dayCounts[8].done").value(1)) // Tue 9 Feb ticked
                .andExpect(jsonPath("$.dayCounts[8].counted").value(1));
        // Done on a day off anyway: ticking Saturday 6 Feb counts it as a done day (8 of 8 so far)
        tick(laptop, "2027-02-06").andExpect(status().isNoContent());
        mvc.perform(get("/api/routines/2027-02"))
                .andExpect(jsonPath("$.dayCounts[5].done").value(1))
                .andExpect(jsonPath("$.dayCounts[5].restingIds", hasSize(0)))
                .andExpect(jsonPath("$.routines[0].done").value(8))
                .andExpect(jsonPath("$.routines[0].possible").value(8))
                .andExpect(jsonPath("$.routines[0].eligible").value(20));
        // A weekly rest day is changed in the Rest Days menu, not one by one
        send(put("/api/routines/item/" + laptop + "/rest-days/2027-02-06"), "{\"rest\":false}")
                .andExpect(status().isBadRequest());

        // The Dashboard counts the same way: January 5 of 21, February 8 of 8 so far
        mvc.perform(get("/api/insights/trends").param("period", "month").param("count", "2"))
                .andExpect(jsonPath("$.periods[0].routineDone").value(5))
                .andExpect(jsonPath("$.periods[0].routinePossible").value(21))
                .andExpect(jsonPath("$.periods[1].routineDone").value(8))
                .andExpect(jsonPath("$.periods[1].routinePossible").value(8));

        // Taking the rest day back makes today count again (8 of 9)
        send(put("/api/routines/item/" + laptop + "/rest-days/2027-02-10"), "{\"rest\":false}")
                .andExpect(jsonPath("$.routines[0].possible").value(9));

        // Reorder by drag: the new order must list every routine of the month once
        String feb = send(post("/api/routines/2027-02"), "{\"name\":\"Stretch\"}").andReturn().getResponse().getContentAsString();
        Number stretch = JsonPath.read(feb, "$.routines[1].id");
        send(put("/api/routines/2027-02/order"), "{\"routineIds\":[" + stretch + "," + laptop + "]}")
                .andExpect(jsonPath("$.routines[*].name", contains("Stretch", "Office laptop")));
        send(put("/api/routines/2027-02/order"), "{\"routineIds\":[" + stretch + "]}")
                .andExpect(status().isBadRequest());
        // January keeps its own order
        mvc.perform(get("/api/routines/2027-01")).andExpect(jsonPath("$.routines[*].name", contains("Office laptop")));
    }

    @Test
    void myStreaksShowsUpToThreeChosenRoutinesAndStaysNextMonth() throws Exception {
        long[] ids = new long[4];
        for (int i = 0; i < 4; i++) {
            String body = send(post("/api/routines/2027-03"), "{\"name\":\"Pick " + i + "\"}")
                    .andReturn().getResponse().getContentAsString();
            ids[i] = ((Number) JsonPath.read(body, "$.routines[" + i + "].id")).longValue();
        }
        // Nothing chosen yet: the screen shows the longest streaks by itself
        mvc.perform(get("/api/routines/2027-03")).andExpect(jsonPath("$.routines[*].streakPick", contains(false, false, false, false)));

        // Choose two: they are marked, the others aren't
        send(put("/api/routines/2027-03/streak-picks"), "{\"routineIds\":[" + ids[2] + "," + ids[0] + "]}")
                .andExpect(jsonPath("$.routines[*].streakPick", contains(true, false, true, false)));
        // At most three
        send(put("/api/routines/2027-03/streak-picks"), "{\"routineIds\":[" + ids[0] + "," + ids[1] + "," + ids[2] + "," + ids[3] + "]}")
                .andExpect(status().isBadRequest());
        // Only routines on this month's list
        send(put("/api/routines/2027-03/streak-picks"), "{\"routineIds\":[999999]}").andExpect(status().isBadRequest());
        // The choice stays next month (April carries March's list over)
        mvc.perform(get("/api/routines/2027-04")).andExpect(jsonPath("$.routines[*].streakPick", contains(true, false, true, false)));
        // An empty list goes back to the automatic top 3
        send(put("/api/routines/2027-03/streak-picks"), "{\"routineIds\":[]}")
                .andExpect(jsonPath("$.routines[*].streakPick", contains(false, false, false, false)));
    }
}
