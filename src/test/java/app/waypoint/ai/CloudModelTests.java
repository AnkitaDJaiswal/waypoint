package app.waypoint.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * OpenAI and Claude, each talking to a stand-in server on this computer (no real API is called, no key is
 * real). Checks what is really sent: the model, the API key header and the JSON schema for structured answers.
 */
class CloudModelTests {

    record Answer(String title, Double targetValue) {
    }

    HttpServer server;
    final AtomicReference<String> lastBody = new AtomicReference<>();
    final AtomicReference<String> lastKeyHeader = new AtomicReference<>();
    volatile String reply = "{\"title\":\"Run 500 km in 2027\",\"targetValue\":500}";
    volatile int statusCode = 200;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", ex -> {
            capture(ex, "Authorization");
            respond(ex, """
                    {"id":"chatcmpl-1","object":"chat.completion","created":1,"model":"gpt-test",
                     "choices":[{"index":0,"finish_reason":"stop","logprobs":null,
                                 "message":{"role":"assistant","content":"%s","refusal":null}}],
                     "usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}""".formatted(escaped()));
        });
        server.createContext("/v1/messages", ex -> {
            capture(ex, "x-api-key");
            respond(ex, """
                    {"id":"msg_1","type":"message","role":"assistant","model":"claude-test",
                     "content":[{"type":"text","text":"%s"}],"stop_reason":"end_turn","stop_sequence":null,
                     "usage":{"input_tokens":1,"output_tokens":1}}""".formatted(escaped()));
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    /** Remembers the body and the API key, whichever header the vendor's SDK puts it in. */
    private void capture(HttpExchange ex, String keyHeader) throws IOException {
        lastBody.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
        String key = ex.getRequestHeaders().getFirst(keyHeader);
        if (key == null) key = ex.getRequestHeaders().getFirst("Authorization");
        lastKeyHeader.set(key == null ? null : key.replaceFirst("^Bearer ", ""));
    }

    private String escaped() {
        return reply.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private void respond(HttpExchange ex, String body) throws IOException {
        byte[] bytes = (statusCode == 200 ? body : "{\"error\":{\"message\":\"down\",\"type\":\"server_error\"}}")
                .getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(statusCode, bytes.length);
        ex.getResponseBody().write(bytes);
        ex.close();
    }

    private CloudAiProperties properties(String key) {
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        return new CloudAiProperties(Duration.ofSeconds(5), 0,
                new CloudAiProperties.Account(key, "gpt-test", base + "/v1"),
                new CloudAiProperties.Account(key, "claude-test", base));
    }

    @Test
    void openAiSendsModelKeyAndSchema() {
        OpenAiModel model = new OpenAiModel(properties("sk-test"));
        assertThat(model.status().ready()).isTrue();
        assertThat(model.status().model()).isEqualTo("gpt-test");

        Answer a = model.structured("Be a coach", "Goal idea: run more", Answer.class);

        assertThat(a).isEqualTo(new Answer("Run 500 km in 2027", 500.0));
        assertThat(lastKeyHeader.get()).isEqualTo("sk-test");
        String sent = lastBody.get().replace(" ", "");
        assertThat(sent).contains("\"model\":\"gpt-test\"").contains("json_schema").contains("targetValue")
                .contains("Goalidea:runmore");
    }

    @Test
    void claudeSendsModelKeyAndSchema() {
        ClaudeModel model = new ClaudeModel(properties("sk-ant-test"));
        assertThat(model.status().ready()).isTrue();

        Answer a = model.structured("Be a coach", "Goal idea: run more", Answer.class);

        assertThat(a).isEqualTo(new Answer("Run 500 km in 2027", 500.0));
        assertThat(lastKeyHeader.get()).isEqualTo("sk-ant-test");
        String sent = lastBody.get().replace(" ", "");
        assertThat(sent).contains("\"model\":\"claude-test\"").contains("json_schema").contains("targetValue");
    }

    @Test
    void plainTextFromBoth() {
        reply = "You finished more tasks this week.";
        assertThat(new OpenAiModel(properties("k")).text("Coach", "facts")).isEqualTo(reply);
        assertThat(new ClaudeModel(properties("k")).text("Coach", "facts")).isEqualTo(reply);
    }

    @Test
    void withoutKeyNothingIsBuiltAndStatusExplains() {
        LanguageModel.Status s = new ClaudeModel(properties(" ")).status();
        assertThat(s.ready()).isFalse();
        assertThat(s.problem()).contains("ANTHROPIC_API_KEY");
        assertThat(new OpenAiModel(properties(null)).status().problem()).contains("OPENAI_API_KEY");
        assertThatThrownBy(() -> new OpenAiModel(properties(null)).text("a", "b")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void serverErrorIsThrownSoTheChainCanFallBack() {
        statusCode = 500;
        assertThatThrownBy(() -> new ClaudeModel(properties("k")).text("a", "b")).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> new OpenAiModel(properties("k")).text("a", "b")).isInstanceOf(RuntimeException.class);
    }

    @Test
    void keyIsNeverPrintedAndDefaultsApply() {
        CloudAiProperties p = new CloudAiProperties(null, null, new CloudAiProperties.Account("sk-secret", null, null), null);
        assertThat(p.toString()).doesNotContain("sk-secret");
        assertThat(p.openai().model()).isEqualTo(CloudAiProperties.DEFAULT_OPENAI_MODEL);
        assertThat(p.claude().configured()).isFalse();
        assertThat(p.timeout()).isEqualTo(Duration.ofSeconds(30));
        assertThat(p.maxRetries()).isEqualTo(1);
    }
}
