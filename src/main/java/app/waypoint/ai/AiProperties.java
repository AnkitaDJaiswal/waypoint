package app.waypoint.ai;

import java.net.InetAddress;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under {@code waypoint.ai.*}.
 *
 * @param baseUrl      where Ollama listens. Must be this computer: anything else is refused at startup,
 *                     so personal data can never be sent to another machine by a config change.
 * @param defaultModel the model used until a different one is picked in Settings
 */
@ConfigurationProperties(prefix = "waypoint.ai")
record AiProperties(String baseUrl, String defaultModel) {

    AiProperties {
        if (baseUrl == null || baseUrl.isBlank()) baseUrl = "http://127.0.0.1:11434";
        if (defaultModel == null || defaultModel.isBlank()) defaultModel = "qwen3.5:4b";
        requireLocal(baseUrl);
    }

    static void requireLocal(String url) {
        String host;
        try {
            host = URI.create(url).getHost();
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("waypoint.ai.base-url is not a valid URL: " + url);
        }
        boolean local;
        try {
            local = host != null && (host.equalsIgnoreCase("localhost") || InetAddress.getByName(host).isLoopbackAddress());
        } catch (Exception e) {
            local = false;
        }
        if (!local) {
            throw new IllegalStateException("waypoint.ai.base-url must point to this computer (localhost or 127.0.0.1). "
                    + "Waypoint never sends your data to another machine. Got: " + url);
        }
    }
}
