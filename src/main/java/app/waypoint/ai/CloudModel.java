package app.waypoint.ai;

import java.util.List;
import java.util.function.Function;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;

/**
 * What OpenAI and Claude have in common: an API key, a model name and a Spring AI {@link ChatModel}.
 *
 * <p>In plain words: both cloud providers are asked the same way, so the asking lives here once. Each subclass
 * only says how to build its own vendor's chat model (OpenAI and Anthropic have different Spring AI classes).
 * If no API key is set, no client is built at all and the provider reports "not set up".
 *
 * <p>Patterns: <b>Template</b>-style reuse through an abstract base class (Don't Repeat Yourself), and
 * <b>Open/Closed</b>: a third provider (for example Gemini) is one new subclass, with no change here or in
 * {@link AiService}.
 */
abstract class CloudModel implements LanguageModel {

    private final AiProvider provider;
    private final CloudAiProperties.Account account;
    private final ChatClient chat; // null when there is no API key

    /**
     * @param factory builds the vendor's chat model; called only when an API key is set. Passed in rather than
     *                an abstract method, so nothing overridable runs inside a constructor.
     */
    protected CloudModel(AiProvider provider, CloudAiProperties.Account account,
            Function<CloudAiProperties.Account, ChatModel> factory) {
        this.provider = provider;
        this.account = account;
        this.chat = account.configured() ? ChatClient.create(factory.apply(account)) : null;
    }

    @Override
    public AiProvider provider() {
        return provider;
    }

    /**
     * No network call here: a key being set is treated as "ready". A real outage shows up when the question is
     * asked, and {@link FallbackModel} then passes it on to the local model.
     */
    @Override
    public Status status() {
        if (chat == null) {
            return Status.notReady(provider, account.model(), false, List.of(),
                    provider.label() + " isn't set up. Set " + provider.keyVariable() + " before starting Waypoint.");
        }
        return new Status(provider, account.model(), true, List.of(), true, null);
    }

    /** The JSON schema of {@code type} is sent as the provider's native structured output format. */
    @Override
    public <T> T structured(String system, String user, Class<T> type) {
        return client().prompt().system(system).user(user).call()
                .entity(type, spec -> spec.useProviderStructuredOutput());
    }

    @Override
    public String text(String system, String user) {
        return client().prompt().system(system).user(user).call().content();
    }

    private ChatClient client() {
        if (chat == null) throw new IllegalStateException(provider.label() + " has no API key");
        return chat;
    }
}
