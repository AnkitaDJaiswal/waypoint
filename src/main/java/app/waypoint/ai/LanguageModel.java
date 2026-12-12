package app.waypoint.ai;

import java.util.List;

/**
 * Any language model Waypoint can ask: local Ollama, OpenAI or Claude.
 *
 * <p>In plain words: this is the "socket" every AI provider plugs into. {@link AiService} only ever talks to
 * this interface, so it does not know or care which company's model answers. Each implementation knows its own
 * model name, address and limits. Tests plug in a fake one, so no real AI is called while testing.
 *
 * <p>Patterns: <b>Strategy</b> (each provider is one interchangeable strategy, picked by {@link ModelSelector})
 * and <b>Dependency inversion</b> (the service depends on this abstraction, never on a vendor library).
 */
interface LanguageModel {

    /**
     * What a provider can do right now.
     *
     * @param provider        who this is
     * @param model           the model it would use, e.g. {@code qwen3.5:4b} or {@code claude-haiku-5-5}
     * @param running         local: the Ollama app answers; cloud: an API key is set
     * @param installedModels local only: models downloaded into Ollama (empty for cloud providers)
     * @param ready           true when a question asked now should get an answer
     * @param problem         when not ready, one friendly sentence on what to do; otherwise null
     */
    record Status(AiProvider provider, String model, boolean running, List<String> installedModels, boolean ready,
            String problem) {

        static Status notReady(AiProvider provider, String model, boolean running, List<String> installed, String problem) {
            return new Status(provider, model, running, installed, false, problem);
        }
    }

    AiProvider provider();

    /** Cheap check, called before every question: no answer is ever generated here. */
    Status status();

    /** Asks for an answer in the shape of {@code type}; the provider constrains the output to its JSON schema. */
    <T> T structured(String system, String user, Class<T> type);

    /** Asks for a short plain-text answer. */
    String text(String system, String user);
}
