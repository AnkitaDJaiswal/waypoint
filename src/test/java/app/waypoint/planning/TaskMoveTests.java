package app.waypoint.planning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** Moves are found by name, and a bad name is a clear error rather than a crash. */
class TaskMoveTests {

    @Test
    void everyMoveIsFoundByItsName() {
        for (TaskMove move : TaskMove.values()) {
            assertThat(TaskMove.named(move.name())).isSameAs(move);
        }
    }

    @Test
    void anUnknownOrMissingMoveIsRefused() {
        assertThatThrownBy(() -> TaskMove.named("YEAR")).hasMessage("Unknown move: YEAR");
        assertThatThrownBy(() -> TaskMove.named(null)).hasMessage("Unknown move: null");
    }

    @Test
    void aDayMoveNeedsADay() {
        assertThatThrownBy(() -> TaskMove.DAY.apply(null, 1, new MoveRequest("DAY", null, null, null)))
                .hasMessage("Pick a day");
    }
}
