package app.waypoint;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A brand-new install creates its own database, with the default life areas, inside the data folder. */
@SpringBootTest
@AutoConfigureMockMvc
class FreshInstallTests {

    @TempDir
    static Path dataDir;

    @DynamicPropertySource
    static void dataFolder(DynamicPropertyRegistry registry) {
        registry.add("waypoint.data-dir", () -> dataDir.resolve("nested/data").toString());
    }

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    MockMvc mvc;

    @Test
    void createsDatabaseFileInDataFolder() {
        assertThat(Files.exists(dataDir.resolve("nested/data/waypoint.db"))).isTrue();
    }

    @Test
    void seedsDefaultLifeAreasInPriorityOrder() {
        assertThat(jdbc.queryForList("select name from life_area order by sort_order", String.class))
                .containsExactly("Health", "Career", "Money", "Relationships");
    }

    @Test
    void reportsSystemInfo() throws Exception {
        mvc.perform(get("/api/system/info"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Waypoint"))
                .andExpect(jsonPath("$.schemaVersion").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));
    }
}
