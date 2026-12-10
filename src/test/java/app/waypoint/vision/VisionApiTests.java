package app.waypoint.vision;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Phase 5: a board per year, tiles from goals, pictures kept in the data folder and in backups. */
@SpringBootTest
@AutoConfigureMockMvc
class VisionApiTests {

    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};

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

    private long goal(int year, String title) throws Exception {
        String json = """
                {"lifeAreaId": 1, "year": %d, "title": "%s", "description": "", "metricUnit": "km",
                 "startValue": 0, "targetValue": 100, "deadline": "%d-12-31"}""".formatted(year, title, year);
        String body = send(post("/api/goals"), json).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.summary.id")).longValue();
    }

    private long id(ResultActions r) throws Exception {
        return ((Number) JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void boardFromGoalsThenEditReorderAndDelete() throws Exception {
        long run = goal(2031, "Run 100 km");
        long read = goal(2031, "Read 12 books");
        long dropped = goal(2031, "Learn the harp");
        send(post("/api/goals/" + dropped + "/abandon"), "{\"reason\":\"not now\"}").andExpect(status().isOk());

        mvc.perform(get("/api/vision/2031")).andExpect(jsonPath("$.tiles", hasSize(0))).andExpect(jsonPath("$.theme").value(nullValue()));

        mvc.perform(post("/api/vision/2031/from-goals"))
                .andExpect(jsonPath("$.tiles", hasSize(2)))
                .andExpect(jsonPath("$.tiles[*].goalId", contains((int) run, (int) read)))
                .andExpect(jsonPath("$.tiles[0].title").value("Run 100 km"));
        // running it again adds nothing new
        mvc.perform(post("/api/vision/2031/from-goals")).andExpect(jsonPath("$.tiles", hasSize(2)));

        long own = id(send(post("/api/vision/2031/tiles"), "{\"title\":\"Calm mornings\",\"size\":\"L\",\"color\":\"#0ea5e9\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.position").value(2)));
        long first = ((Number) JsonPath.read(mvc.perform(get("/api/vision/2031")).andReturn().getResponse().getContentAsString(),
                "$.tiles[0].id")).longValue();

        send(put("/api/vision/tiles/" + first), "{\"goalId\":" + run + ",\"title\":\"\",\"affirmation\":\"I run with joy.\","
                + "\"imageIdea\":\"trail at sunrise\",\"size\":\"t\"}")
                .andExpect(jsonPath("$.title").value("Run 100 km"))
                .andExpect(jsonPath("$.size").value("T"))
                .andExpect(jsonPath("$.affirmation").value("I run with joy."));

        send(put("/api/vision/2031/theme"), "{\"theme\":\"Strong and curious\"}").andExpect(jsonPath("$.theme").value("Strong and curious"));
        send(put("/api/vision/2031/order"), "[" + own + "," + first + "]")
                .andExpect(jsonPath("$.tiles[0].id").value((int) own))
                .andExpect(jsonPath("$.tiles[1].id").value((int) first));

        // bad input is refused
        send(post("/api/vision/2031/tiles"), "{\"title\":\" \"}").andExpect(status().isBadRequest());
        send(post("/api/vision/2031/tiles"), "{\"title\":\"x\",\"size\":\"XL\"}").andExpect(status().isBadRequest());
        send(post("/api/vision/2031/tiles"), "{\"title\":\"x\",\"color\":\"red\"}").andExpect(status().isBadRequest());
        send(post("/api/vision/2031/tiles"), "{\"goalId\":" + goal(2032, "Other year") + "}").andExpect(status().isBadRequest());
        send(put("/api/vision/2032/order"), "[" + own + "]").andExpect(status().isBadRequest());

        mvc.perform(delete("/api/vision/tiles/" + own)).andExpect(status().isNoContent());
        mvc.perform(get("/api/vision/2031")).andExpect(jsonPath("$.tiles", hasSize(2)));
        mvc.perform(delete("/api/vision/tiles/" + own)).andExpect(status().isNotFound());
    }

    @Test
    void picturesStayInTheDataFolderAndGoIntoBackups() throws Exception {
        long tile = id(send(post("/api/vision/2033/tiles"), "{\"title\":\"Home by the sea\"}"));

        mvc.perform(multipart("/api/vision/tiles/" + tile + "/image")
                        .file(new MockMultipartFile("file", "notes.txt", "image/png", "just text".getBytes())))
                .andExpect(status().isBadRequest());

        String body = mvc.perform(multipart("/api/vision/tiles/" + tile + "/image")
                        .file(new MockMultipartFile("file", "sea.png", "image/png", PNG)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String name = JsonPath.read(body, "$.image");
        assertThat(name).matches(VisionImages.NAME.pattern()).endsWith(".png");
        assertThat(Files.readAllBytes(dataDir.resolve("vision").resolve(name))).isEqualTo(PNG);

        mvc.perform(get("/api/vision/images/" + name))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(PNG));
        mvc.perform(get("/api/vision/images/..%2Fwaypoint.db")).andExpect(status().is4xxClientError());

        // the export carries the picture
        byte[] zip = mvc.perform(get("/api/backup/export")).andReturn().getResponse().getContentAsByteArray();
        List<String> names = new ArrayList<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry e; (e = in.getNextEntry()) != null; ) names.add(e.getName());
        }
        assertThat(names).contains("vision/" + name);

        // replacing the picture removes the old file; removing it clears the tile
        String second = JsonPath.read(mvc.perform(multipart("/api/vision/tiles/" + tile + "/image")
                .file(new MockMultipartFile("file", "sea2.png", "image/png", PNG))).andReturn().getResponse().getContentAsString(), "$.image");
        assertThat(Files.exists(dataDir.resolve("vision").resolve(name))).isFalse();
        mvc.perform(delete("/api/vision/tiles/" + tile + "/image")).andExpect(jsonPath("$.image").value(nullValue()));
        assertThat(Files.exists(dataDir.resolve("vision").resolve(second))).isFalse();

        // restoring the earlier backup brings the first picture back into the folder
        mvc.perform(multipart("/api/backup/restore").file(new MockMultipartFile("file", "b.zip", "application/zip", zip)))
                .andExpect(status().isOk());
        assertThat(Files.exists(dataDir.resolve("vision").resolve(name))).isTrue();
        mvc.perform(delete("/api/backup/restore")).andExpect(status().isOk());
    }
}
