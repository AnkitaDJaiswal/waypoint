package app.waypoint.ai;

import app.waypoint.system.AppSettings;
import java.util.Locale;
import org.springframework.stereotype.Component;

/**
 * The AI choices the person makes in Settings, saved in the local database.
 *
 * <p>In plain words: one small class owns "is AI on, which local model, which provider", so the service, the
 * Ollama model and the selector all read the same answer instead of each poking at raw settings keys
 * (Single Responsibility).
 */
@Component
class AiPreferences {

    static final String ENABLED = "ai.enabled";
    static final String MODEL = "ai.model";
    static final String PROVIDER = "ai.provider";

    private final AppSettings settings;
    private final AiProperties properties;

    AiPreferences(AppSettings settings, AiProperties properties) {
        this.settings = settings;
        this.properties = properties;
    }

    boolean enabled() {
        return settings.get(ENABLED).map(Boolean::parseBoolean).orElse(true);
    }

    void setEnabled(boolean enabled) {
        settings.put(ENABLED, Boolean.toString(enabled));
    }

    /** The Ollama model picked in Settings, or the default from configuration. */
    String localModel() {
        return settings.get(MODEL).orElse(properties.defaultModel());
    }

    void setLocalModel(String name) {
        settings.put(MODEL, name);
    }

    /** Which provider answers first. Always {@link AiProvider#LOCAL} until the person opts in to a cloud one. */
    AiProvider provider() {
        return settings.get(PROVIDER).map(AiPreferences::parse).orElse(AiProvider.LOCAL);
    }

    void setProvider(AiProvider provider) {
        settings.put(PROVIDER, provider.name());
    }

    /** Unknown or old values fall back to local: the safe choice, since nothing leaves the computer. */
    private static AiProvider parse(String value) {
        try {
            return AiProvider.valueOf(value.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return AiProvider.LOCAL;
        }
    }
}
