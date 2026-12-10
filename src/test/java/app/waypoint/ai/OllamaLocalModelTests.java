package app.waypoint.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Talks to a stand-in Ollama server on this computer, to check what Waypoint really sends:
 * the chosen model, thinking off, and a JSON schema that constrains the answer.
 */
class OllamaLocalModelTests {

    record Answer(String title, Double targetValue) {
    }

    HttpServer server;
    final AtomicReference<String> lastChat = new AtomicReference<>();
    volatile String reply = "{\"title\":\"Run 500 km in 2027\",\"targetValue\":500}";

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/tags", ex -> respond(ex, """
                {"models":[{"name":"qwen3.5:4b","model":"qwen3.5:4b","size":3400000000,"digest":"abc",
                "details":{"format":"gguf","family":"qwen35","parameter_size":"4B","quantization_level":"Q4_K_M"}}]}"""));
        server.createContext("/api/chat", ex -> {
            lastChat.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            String content = reply.replace("\\", "\\\\").replace("\"", "\\\"");
            respond(ex, """
                    {"model":"qwen3.5:4b","created_at":"2027-02-10T07:30:00Z",
                     "message":{"role":"assistant","content":"%s"},"done":true,"done_reason":"stop"}""".formatted(content));
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private static void respond(com.sun.net.httpserver.HttpExchange ex, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(200, bytes.length);
        ex.getResponseBody().write(bytes);
        ex.close();
    }

    private OllamaLocalModel model() {
        return new OllamaLocalModel(new AiProperties("http://127.0.0.1:" + server.getAddress().getPort(), "qwen3.5:4b"));
    }

    @Test
    void listsInstalledModels() {
        LocalModel.Status status = model().status();
        assertThat(status.running()).isTrue();
        assertThat(status.installedModels()).containsExactly("qwen3.5:4b");
    }

    @Test
    void asksForStructuredAnswerWithSchemaAndNoThinking() {
        Answer a = model().structured("qwen3.5:2b", "Be a coach", "Goal idea: run more", Answer.class);

        assertThat(a.title()).isEqualTo("Run 500 km in 2027");
        assertThat(a.targetValue()).isEqualTo(500.0);
        String sent = lastChat.get().replace(" ", "");
        assertThat(sent).contains("\"model\":\"qwen3.5:2b\"");
        assertThat(sent).contains("\"think\":false");
        assertThat(sent).contains("\"format\":{");
        assertThat(sent).contains("targetValue");
        assertThat(sent).contains("Goalidea:runmore");
    }

    @Test
    void plainTextAnswer() {
        reply = "You finished more tasks this week.";
        assertThat(model().text("qwen3.5:4b", "Coach", "facts")).isEqualTo("You finished more tasks this week.");
    }

    @Test
    void reportsNotRunningWhenNothingListens() {
        int port = server.getAddress().getPort();
        server.stop(0);
        LocalModel m = new OllamaLocalModel(new AiProperties("http://127.0.0.1:" + port, "qwen3.5:4b"));
        assertThat(m.status().running()).isFalse();
    }

    @Test
    void refusesAnythingButThisComputer() {
        assertThatThrownBy(() -> new AiProperties("https://api.example.com", "x"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("this computer");
        assertThatThrownBy(() -> new AiProperties("http://192.168.1.20:11434", "x"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(new AiProperties("http://localhost:11434", "x").baseUrl()).isEqualTo("http://localhost:11434");
        assertThat(new AiProperties(null, null).defaultModel()).isEqualTo("qwen3.5:4b");
    }
}
