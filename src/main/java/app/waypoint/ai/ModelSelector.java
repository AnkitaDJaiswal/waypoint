package app.waypoint.ai;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Picks which model answers, from the provider chosen in Settings.
 *
 * <p>In plain words: Spring hands this class every {@link LanguageModel} it found (local, OpenAI, Claude). This
 * class files them by provider and, for each question, gives back the right one:
 * <ul>
 *   <li>Local chosen (the default): just the local model.</li>
 *   <li>A cloud provider chosen: a {@link FallbackModel} chain, cloud first, then local.</li>
 * </ul>
 *
 * <p>Patterns: <b>Strategy</b> (the models are interchangeable strategies chosen at runtime) and
 * <b>Chain of Responsibility</b> (built here, so the chain's order and its privacy rule live in one place).
 */
@Component
class ModelSelector {

    private final Map<AiProvider, LanguageModel> byProvider = new EnumMap<>(AiProvider.class);
    private final AiPreferences preferences;

    ModelSelector(List<LanguageModel> models, AiPreferences preferences) {
        this.preferences = preferences;
        for (LanguageModel m : models) {
            LanguageModel previous = byProvider.put(m.provider(), m);
            if (previous != null) {
                throw new IllegalStateException("Two language models claim " + m.provider() + ": "
                        + previous.getClass().getSimpleName() + " and " + m.getClass().getSimpleName());
            }
        }
        if (!byProvider.containsKey(AiProvider.LOCAL)) throw new IllegalStateException("The local model is missing");
    }

    /** The model (or chain of models) that should answer the next question. */
    LanguageModel current() {
        LanguageModel local = local();
        AiProvider chosen = preferences.provider();
        if (!chosen.isCloud() || !byProvider.containsKey(chosen)) return local;
        // Cloud first, local as the safety net. Never local first: a local failure must not send data out.
        return new FallbackModel(byProvider.get(chosen), local);
    }

    LanguageModel local() {
        return byProvider.get(AiProvider.LOCAL);
    }

    /** The cloud providers, in a fixed order, whether or not they are set up. */
    List<LanguageModel> cloud() {
        return byProvider.values().stream().filter(m -> m.provider().isCloud()).toList();
    }

    /** True when this provider could answer: local is always selectable; a cloud one needs its API key. */
    boolean isAvailable(AiProvider provider) {
        LanguageModel m = byProvider.get(provider);
        return m != null && (!provider.isCloud() || m.status().running());
    }
}
