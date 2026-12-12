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

/**
 * Talks to Ollama on this computer through Spring AI. Nothing here ever reaches the internet.
 *
 * <p>In plain words: the default, private provider. {@link AiProperties} refuses any address that is not this
 * computer, so a config change can never turn this into a cloud call. It is also the safety net at the end of
 * every fallback chain (see {@link FallbackModel}).
 */
@Component
class OllamaModel implements LanguageModel {

    private final OllamaApi api;
    private final ChatClient chat;
    private final AiPreferences preferences;

    OllamaModel(AiProperties properties, AiPreferences preferences) {
        this.preferences = preferences;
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
    public AiProvider provider() {
        return AiProvider.LOCAL;
    }

    /** Ready when Ollama answers AND the model picked in Settings is downloaded. */
    @Override
    public Status status() {
        String model = preferences.localModel();
        List<String> installed;
        try {
            installed = api.listModels().models().stream().map(OllamaApi.Model::name).sorted().toList();
        } catch (RuntimeException e) {
            return Status.notReady(provider(), model, false, List.of(),
                    "Ollama isn't running. Open the Ollama app, then try again.");
        }
        if (installed.stream().noneMatch(name -> sameModel(name, model))) {
            return Status.notReady(provider(), model, true, installed,
                    "The model " + model + " isn't downloaded yet. See Settings for the one-line command.");
        }
        return new Status(provider(), model, true, installed, true, null);
    }

    /** Ollama lists "llama3.2" as "llama3.2:latest", so both spellings count as the same model. */
    static boolean sameModel(String installed, String wanted) {
        return installed.equals(wanted) || installed.equals(wanted + ":latest");
    }

    /** Ollama gets the JSON schema as "format", so the model can only answer in that shape. */
    @Override
    public <T> T structured(String system, String user, Class<T> type) {
        return chat.prompt().system(system).user(user).options(options()).call()
                .entity(type, spec -> spec.useProviderStructuredOutput());
    }

    @Override
    public String text(String system, String user) {
        return chat.prompt().system(system).user(user).options(options()).call().content();
    }

    private OllamaChatOptions.Builder options() {
        OllamaChatOptions.Builder b = OllamaChatOptions.builder();
        b.model(preferences.localModel());
        b.temperature(0.3);
        b.disableThinking();
        b.keepAlive("10m");
        return b;
    }
}
