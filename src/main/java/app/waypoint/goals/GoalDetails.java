package app.waypoint.goals;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * What you type when creating or editing a goal. {@code progressBy}, {@code source} and {@code sourceRoutineId}
 * may be left out: the goal then counts from start to target with numbers typed on its page.
 */
record GoalDetails(
        @NotNull Long lifeAreaId,
        @Min(2000) @Max(2100) int year,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        @Size(max = 40) String metricUnit,
        Double startValue,
        Double targetValue,
        LocalDate deadline,
        ProgressBy progressBy,
        GoalSource source,
        Long sourceRoutineId) {
}
