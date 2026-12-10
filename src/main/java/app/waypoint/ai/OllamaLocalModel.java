package app.waypoint.ai;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.ollama.api.OllamaApi;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Talks to Ollama on this computer through Spring AI. Nothing here ever reaches the internet. */
@Component
class OllamaLocalModel implements LocalModel {

    private final OllamaApi api;
    private final ChatClient chat;

    OllamaLocalModel(AiProperties properties) {
        // No proxy, short connect timeout, generous read timeout: small models on a laptop can take a while.
        HttpClient http = HttpClient.newBuilder()
                .proxy(HttpClient.Builder.NO_PROXY)
                .connectTimeout(Duration.ofSeconds(3))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofMinutes(3));
        this.api = OllamaApi.builder()
                .baseUrl(properties.baseUrl())
                .restClientBuilder(RestClient.builder().requestFactory(factory))
                .build();
        this.chat = ChatClient.create(OllamaChatModel.builder()
                .ollamaApi(api)
                .options(OllamaChatOptions.builder().model(properties.defaultModel()).build())
                // Fail fast: the screens show a friendly message instead of waiting through retries.
                .retryTemplate(new RetryTemplate(RetryPolicy.withMaxRetries(0)))
                .build());
    }

    @Override
    public Status status() {
        try {
            List<String> models = api.listModels().models().stream().map(OllamaApi.Model::name).sorted().toList();
            return new Status(true, models);
        } catch (RuntimeException e) {
            return new Status(false, List.of());
        }
    }

    /** Ollama gets the JSON schema as "format", so the model can only answer in that shape. */
    @Override
    public <T> T structured(String model, String system, String user, Class<T> type) {
        return chat.prompt().system(system).user(user).options(options(model)).call()
                .entity(type, spec -> spec.useProviderStructuredOutput());
    }

    @Override
    public String text(String model, String system, String user) {
        return chat.prompt().system(system).user(user).options(options(model)).call().content();
    }

    private static OllamaChatOptions.Builder options(String model) {
        OllamaChatOptions.Builder b = OllamaChatOptions.builder();
        b.model(model);
        b.temperature(0.3);
        b.disableThinking();
        b.keepAlive("10m");
        return b;
    }
}
