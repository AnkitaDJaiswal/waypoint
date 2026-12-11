package app.waypoint.ai;

import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * One link in a chain of models: try {@code first}; if it isn't ready or fails, pass the request to {@code next}.
 *
 * <p>In plain words: like a help desk. The first person tries; if they can't help, they hand you to the next
 * person, and you never have to know who actually answered. Waypoint uses it as "chosen cloud model, then the
 * local model", so a cloud outage or a lost Wi-Fi connection still gets an answer from this computer.
 *
 * <p>Pattern: <b>Chain of Responsibility</b>. Because a {@code FallbackModel} is itself a {@link LanguageModel},
 * links nest into a chain of any length ({@code new FallbackModel(a, new FallbackModel(b, c))}), and
 * {@link AiService} can't tell a chain from a single model (<b>Liskov substitution</b>).
 *
 * <p>Privacy rule, kept by {@link ModelSelector}: a chain may fall back from the cloud to the local model, never
 * the other way round, so a local failure can never send data out.
 */
final class FallbackModel implements LanguageModel {

    private static final Logger log = LoggerFactory.getLogger(FallbackModel.class);

    private final LanguageModel first;
    private final LanguageModel next;

    FallbackModel(LanguageModel first, LanguageModel next) {
        this.first = first;
        this.next = next;
    }

    /** The chain is named after the provider the person chose, even when the next one is answering. */
    @Override
    public AiProvider provider() {
        return first.provider();
    }

    /** The status of whoever would answer now: {@code first} if ready, else {@code next} if ready, else first's problem. */
    @Override
    public Status status() {
        Status s = first.status();
        if (s.ready()) return s;
        Status n = next.status();
        return n.ready() ? n : s;
    }

    @Override
    public <T> T structured(String system, String user, Class<T> type) {
        return handle(model -> model.structured(system, user, type));
    }

    @Override
    public String text(String system, String user) {
        return handle(model -> model.text(system, user));
    }

    private <R> R handle(Function<LanguageModel, R> request) {
        RuntimeException failure = null;
        if (first.status().ready()) {
            try {
                return request.apply(first);
            } catch (RuntimeException e) {
                failure = e;
                log.warn("{} couldn't answer, passing the request to {}: {}", first.provider(), next.provider(), e.toString());
            }
        }
        if (next.status().ready()) return request.apply(next);
        throw failure != null ? failure : new IllegalStateException("No language model in the chain is ready");
    }
}
