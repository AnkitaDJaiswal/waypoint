package app.waypoint.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The chain of responsibility and the selector that builds it, with plain fakes and no Spring. */
class FallbackModelTests {

    /** A tiny model that answers with its own name, or fails, and remembers that it was asked. */
    static class Stub implements LanguageModel {
        final AiProvider provider;
        boolean ready = true;
        boolean fail;
        final List<String> asked = new ArrayList<>();

        Stub(AiProvider provider) {
            this.provider = provider;
        }

        @Override
        public AiProvider provider() {
            return provider;
        }

        @Override
        public Status status() {
            return ready ? new Status(provider, provider.name().toLowerCase(), true, List.of(), true, null)
                    : Status.notReady(provider, "m", false, List.of(), provider + " not ready");
        }

        @Override
        public <T> T structured(String system, String user, Class<T> type) {
            return type.cast(text(system, user));
        }

        @Override
        public String text(String system, String user) {
            asked.add(user);
            if (fail) throw new IllegalStateException(provider + " failed");
            return provider.name();
        }
    }

    final Stub cloud = new Stub(AiProvider.CLAUDE);
    final Stub local = new Stub(AiProvider.LOCAL);
    final FallbackModel chain = new FallbackModel(cloud, local);

    @Test
    void firstAnswersWhenReady() {
        assertThat(chain.text("s", "q")).isEqualTo("CLAUDE");
        assertThat(local.asked).isEmpty();
        assertThat(chain.status().provider()).isEqualTo(AiProvider.CLAUDE);
    }

    @Test
    void failurePassesTheSameRequestToTheNext() {
        cloud.fail = true;
        assertThat(chain.structured("s", "q", String.class)).isEqualTo("LOCAL");
        assertThat(cloud.asked).containsExactly("q");
        assertThat(local.asked).containsExactly("q");
    }

    @Test
    void notReadyIsSkippedWithoutAsking() {
        cloud.ready = false;
        assertThat(chain.text("s", "q")).isEqualTo("LOCAL");
        assertThat(cloud.asked).isEmpty();
        assertThat(chain.status().provider()).isEqualTo(AiProvider.LOCAL);
    }

    @Test
    void whenNobodyCanAnswerTheFirstProblemIsKept() {
        cloud.fail = true;
        local.ready = false;
        assertThatThrownBy(() -> chain.text("s", "q")).hasMessage("CLAUDE failed");
        cloud.ready = false;
        assertThat(chain.status().problem()).isEqualTo("CLAUDE not ready");
        assertThatThrownBy(() -> chain.text("s", "q")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void linksNestIntoLongerChains() {
        Stub openAi = new Stub(AiProvider.OPENAI);
        openAi.fail = true;
        cloud.fail = true;
        LanguageModel three = new FallbackModel(openAi, chain);
        assertThat(three.text("s", "q")).isEqualTo("LOCAL");
    }

    // ---- ModelSelector ----

    private ModelSelector selector(AiProvider chosen, LanguageModel... models) {
        AiPreferences preferences = new AiPreferences(null, new AiProperties(null, null)) {
            @Override
            AiProvider provider() {
                return chosen;
            }
        };
        return new ModelSelector(List.of(models), preferences);
    }

    @Test
    void selectorUsesLocalByDefaultAndChainsCloudThenLocal() {
        assertThat(selector(AiProvider.LOCAL, local, cloud).current()).isSameAs(local);

        LanguageModel current = selector(AiProvider.CLAUDE, local, cloud).current();
        assertThat(current).isInstanceOf(FallbackModel.class);
        cloud.fail = true;
        assertThat(current.text("s", "q")).isEqualTo("LOCAL");

        // A chosen provider with no model behind it falls back to local alone.
        assertThat(selector(AiProvider.OPENAI, local, cloud).current()).isSameAs(local);
    }

    @Test
    void selectorKnowsWhichProvidersCanBePicked() {
        cloud.ready = false;
        ModelSelector s = selector(AiProvider.LOCAL, local, cloud);
        assertThat(s.isAvailable(AiProvider.LOCAL)).isTrue();
        assertThat(s.isAvailable(AiProvider.CLAUDE)).isFalse();
        assertThat(s.isAvailable(AiProvider.OPENAI)).isFalse();
        assertThat(s.cloud()).containsExactly(cloud);
    }

    @Test
    void selectorRefusesDuplicatesAndMissingLocal() {
        assertThatThrownBy(() -> selector(AiProvider.LOCAL, local, new Stub(AiProvider.LOCAL)))
                .hasMessageContaining("Two language models");
        assertThatThrownBy(() -> selector(AiProvider.LOCAL, cloud)).hasMessageContaining("local model is missing");
    }
}
