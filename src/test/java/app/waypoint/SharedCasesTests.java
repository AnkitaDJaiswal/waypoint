package app.waypoint;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * In plain words: plays the orders in {@code shared-tests/routines.json} and {@code today.json} against the Java rules and compares every
 * answer. The iPhone's TypeScript rules play the very same files ({@code frontend/src/phone/tests}), so the two can
 * never quietly start to differ. After changing a rule on purpose, refill the answers with -Dshared.record=true.
 */
@SpringBootTest
@AutoConfigureMockMvc
class SharedCasesTests {

    private static final List<Path> FILES = List.of(Path.of("shared-tests/routines.json"), Path.of("shared-tests/today.json"));
    /** Emptied before every case. Rows that belong to these (a day's top 3, a routine's ticks) go with them. */
    private static final List<String> TABLES = List.of("routine_month_plan", "routine", "goal", "task", "day_rating", "day_note",
            "health_day", "health_targets", "brain_dump_entry", "activity_day", "sync_stamp");
    /** Lists of ids in an answer. */
    private static final Set<String> ID_LISTS = Set.of("restingIds", "priorities");

    /** The same "today" as in the file. */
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
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    JsonMapper json;

    @TestFactory
    List<DynamicTest> everyCase() throws Exception {
        boolean record = Boolean.getBoolean("shared.record");
        List<DynamicTest> tests = new ArrayList<>();
        for (Path path : FILES) {
            JsonNode file = json.readTree(Files.readString(path));
            for (JsonNode c : file.get("cases")) {
                tests.add(DynamicTest.dynamicTest(c.get("name").asString(), () -> play(c, record)));
            }
            if (record) {
                tests.add(DynamicTest.dynamicTest("write down " + path, () -> Files.writeString(path, text(file))));
            }
        }
        return tests;
    }

    private void play(JsonNode c, boolean record) throws Exception {
        TABLES.forEach(table -> jdbc.update("delete from " + table));
        if (c.has("given")) { // rows no order on the iPhone can make yet, such as goals
            c.get("given").forEach(sql -> jdbc.update(sql.asString()));
        }
        Map<String, Long> ids = new LinkedHashMap<>();
        for (JsonNode step : c.get("steps")) {
            String[] order = withIds(step.get("do").asString(), ids).split(" ", 2);
            var req = request(HttpMethod.valueOf(order[0]), java.net.URI.create(order[1]));
            if (step.has("body")) {
                req.contentType(MediaType.APPLICATION_JSON).content(withIds(json.writeValueAsString(step.get("body")), ids));
            }
            var res = mvc.perform(req).andReturn().getResponse();
            JsonNode body = res.getContentAsString().isEmpty() ? null : json.readTree(res.getContentAsString());
            learnIds(body, ids);
            ObjectNode answer = json.createObjectNode().put("status", res.getStatus());
            // A 404 is Spring's own page; only its status is part of the promise
            if (body != null && res.getStatus() != 404) {
                answer.set("body", withNames(body, ids));
            }
            if (record) {
                ((ObjectNode) step).set("answer", answer);
            } else {
                assertThat(answer).as(step.get("do").asString()).isEqualTo(step.get("answer"));
            }
        }
    }

    /** {Walk} becomes that routine's id ("{Walk}" in quotes, inside a body, becomes a number). */
    private static String withIds(String text, Map<String, Long> ids) {
        for (var e : ids.entrySet()) {
            text = text.replace("\"{" + e.getKey() + "}\"", e.getValue().toString()).replace("{" + e.getKey() + "}", e.getValue().toString());
        }
        return text;
    }

    /** Remembers every "id" that comes with a name, a title or a text. */
    private static void learnIds(JsonNode node, Map<String, Long> ids) {
        if (node == null) {
            return;
        }
        if (node.isObject() && node.has("id")) {
            for (String field : List.of("name", "title", "text")) {
                if (node.has(field)) {
                    ids.put(node.get(field).asString(), node.get("id").asLong());
                }
            }
        }
        node.forEach(child -> learnIds(child, ids));
    }

    /** Ids differ between the Mac and the iPhone, so answers are compared by name. */
    private JsonNode withNames(JsonNode node, Map<String, Long> ids) {
        Map<Long, String> names = new HashMap<>();
        ids.forEach((name, id) -> names.put(id, name));
        return named(node, "", names);
    }

    private JsonNode named(JsonNode node, String field, Map<Long, String> names) {
        if (node.isObject()) {
            ObjectNode out = json.createObjectNode();
            node.propertyStream().forEach(e -> out.set(
                    field.equals("listNumbers") ? names.get(Long.valueOf(e.getKey())) : e.getKey(), named(e.getValue(), e.getKey(), names)));
            return out;
        }
        if (node.isArray()) {
            var out = json.createArrayNode();
            node.forEach(child -> out.add(named(child, ID_LISTS.contains(field) ? "id" : "", names)));
            return out;
        }
        return field.equals("id") ? json.valueToTree(names.get(node.asLong())) : node;
    }

    /** One line per step, so a changed answer shows as one changed line. */
    private String text(JsonNode file) {
        List<String> cases = new ArrayList<>();
        for (JsonNode c : file.get("cases")) {
            List<String> steps = new ArrayList<>();
            c.get("steps").forEach(s -> steps.add("      " + json.writeValueAsString(s)));
            String given = c.has("given") ? "\"given\": " + json.writeValueAsString(c.get("given")) + ", " : "";
            cases.add("    { \"name\": " + json.writeValueAsString(c.get("name")) + ", " + given + "\"steps\": [\n" + String.join(",\n", steps) + "\n    ] }");
        }
        return "{\n  \"about\": " + json.writeValueAsString(file.get("about")) + ",\n  \"today\": " + json.writeValueAsString(file.get("today"))
                + ",\n  \"cases\": [\n" + String.join(",\n", cases) + "\n  ]\n}\n";
    }
}
