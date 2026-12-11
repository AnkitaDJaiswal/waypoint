package app.waypoint.ai;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under {@code waypoint.ai.cloud.*} for the optional cloud providers.
 *
 * <p>In plain words: API keys come only from environment variables ({@code OPENAI_API_KEY},
 * {@code ANTHROPIC_API_KEY}) through application.properties, so a key is never written into the code or the
 * database. No key means that provider simply shows as "not set up".
 *
 * @param timeout    how long one cloud request may take before giving up
 * @param maxRetries extra attempts after a failed request (kept small: a stuck screen is worse than a quick fallback)
 * @param openai     the OpenAI account
 * @param claude     the Anthropic (Claude) account
 */
@ConfigurationProperties(prefix = "waypoint.ai.cloud")
record CloudAiProperties(Duration timeout, Integer maxRetries, Account openai, Account claude) {

    static final String DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";
    static final String DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";

    CloudAiProperties {
        if (timeout == null || timeout.isNegative() || timeout.isZero()) timeout = Duration.ofSeconds(30);
        if (maxRetries == null || maxRetries < 0) maxRetries = 1;
        openai = Account.withDefaults(openai, DEFAULT_OPENAI_MODEL);
        claude = Account.withDefaults(claude, DEFAULT_CLAUDE_MODEL);
    }

    /**
     * One cloud account.
     *
     * @param apiKey  secret key; blank means "not set up"
     * @param model   the model to ask
     * @param baseUrl optional address override (tests point it at a stand-in server); blank means the real service
     */
    record Account(String apiKey, String model, String baseUrl) {

        static Account withDefaults(Account a, String defaultModel) {
            if (a == null) return new Account(null, defaultModel, null);
            String model = a.model() == null || a.model().isBlank() ? defaultModel : a.model().strip();
            return new Account(a.apiKey(), model, a.baseUrl());
        }

        boolean configured() {
            return apiKey != null && !apiKey.isBlank();
        }

        boolean hasBaseUrl() {
            return baseUrl != null && !baseUrl.isBlank();
        }

        /** Never print the key: records include every field in toString by default, which would leak it to logs. */
        @Override
        public String toString() {
            return "Account[model=" + model + ", apiKey=" + (configured() ? "****" : "(none)") + "]";
        }
    }
}
