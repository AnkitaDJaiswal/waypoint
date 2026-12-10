package app.waypoint.goals;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class GoalProgressTests {

    private static ProgressEntry add(double amount) {
        return new ProgressEntry(1L, LocalDate.of(2027, 1, 1), ProgressKind.ADD, amount, null);
    }

    private static ProgressEntry set(double amount) {
        return new ProgressEntry(1L, LocalDate.of(2027, 1, 2), ProgressKind.SET, amount, null);
    }

    @Test
    void addsUpRunningTotal() {
        double current = GoalProgress.currentValue(0, List.of(add(5), add(7.5)));
        assertThat(current).isEqualTo(12.5);
        assertThat(GoalProgress.percent(0, 500.0, current)).isEqualTo(3);
    }

    @Test
    void setReplacesTotalAndLaterAddsBuildOnIt() {
        assertThat(GoalProgress.currentValue(0, List.of(add(10), set(100), add(5)))).isEqualTo(105);
    }

    @Test
    void worksForGoalsThatGoDown() {
        // Weight from 70 kg to 60 kg; now 65 kg is halfway.
        assertThat(GoalProgress.percent(70, 60.0, 65)).isEqualTo(50);
    }

    @Test
    void clampsBetweenZeroAndHundred() {
        assertThat(GoalProgress.percent(0, 10.0, 15)).isEqualTo(100);
        assertThat(GoalProgress.percent(0, 10.0, -3)).isZero();
    }

    @Test
    void noPercentWithoutNumberTarget() {
        assertThat(GoalProgress.percent(0, null, 5)).isNull();
    }
}
