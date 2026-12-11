package app.waypoint.ai;

/**
 * The places an AI answer can come from.
 *
 * <p>In plain words: {@code LOCAL} runs on this computer and is the default. The other two are cloud services:
 * using them means the text of that one request (for example a brain dump note, or task titles) is sent to that
 * company. They only work when their API key is set before Waypoint starts AND the person picks them in Settings.
 *
 * @param label       the name shown on screen
 * @param keyVariable the environment variable that holds the API key (cloud only)
 */
enum AiProvider {
    LOCAL("Local (Ollama on this computer)", null),
    OPENAI("OpenAI", "OPENAI_API_KEY"),
    CLAUDE("Claude by Anthropic", "ANTHROPIC_API_KEY");

    private final String label;
    private final String keyVariable;

    AiProvider(String label, String keyVariable) {
        this.label = label;
        this.keyVariable = keyVariable;
    }

    String label() {
        return label;
    }

    String keyVariable() {
        return keyVariable;
    }

    /** True when a request leaves this computer. */
    boolean isCloud() {
        return this != LOCAL;
    }
}
