package app.waypoint.goals;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** What other modules (the dashboard) may read about goals. */
@Component
@Transactional(readOnly = true)
public class GoalsApi {

    private final GoalRepository goals;
    private final ProgressEntryRepository progress;
    private final LifeAreaRepository areas;

    GoalsApi(GoalRepository goals, ProgressEntryRepository progress, LifeAreaRepository areas) {
        this.goals = goals;
        this.progress = progress;
        this.areas = areas;
    }

    /** A goal's percent at the end of each period; null where the goal has no number target. */
    public record GoalTrend(long goalId, String title, long lifeAreaId, String status, String unit,
            Double target, List<Double> values, List<Integer> percents) {
    }

    public record Area(long id, String name, String color) {
    }

    /** A goal as other modules see it (the vision board). */
    public record GoalRef(long id, String title, long lifeAreaId, String status) {
    }

    public List<GoalRef> goals(int year) {
        return goals.findByYearOrderBySortOrderAscIdAsc(year).stream()
                .map(g -> new GoalRef(g.getId(), g.getTitle(), g.getLifeAreaId(), g.getStatus().name())).toList();
    }

    public List<Area> lifeAreas() {
        return areas.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(a -> new Area(a.getId(), a.getName(), a.getColor())).toList();
    }

    public List<GoalTrend> trends(int year, List<LocalDate> periodEnds) {
        List<Goal> list = goals.findByYearOrderBySortOrderAscIdAsc(year);
        Map<Long, List<ProgressEntry>> entries = progress
                .findByGoalIdInOrderByEntryDateAscIdAsc(list.stream().map(Goal::getId).toList()).stream()
                .collect(Collectors.groupingBy(ProgressEntry::getGoalId));
        List<GoalTrend> out = new ArrayList<>();
        for (Goal g : list) {
            List<ProgressEntry> es = entries.getOrDefault(g.getId(), List.of());
            List<Double> values = new ArrayList<>();
            List<Integer> percents = new ArrayList<>();
            for (LocalDate end : periodEnds) {
                double value = GoalProgress.currentValue(g.getStartValue(),
                        es.stream().filter(e -> !e.getEntryDate().isAfter(end)).toList());
                values.add(value);
                percents.add(GoalProgress.percent(g.getStartValue(), g.getTargetValue(), value));
            }
            out.add(new GoalTrend(g.getId(), g.getTitle(), g.getLifeAreaId(), g.getStatus().name(), g.getMetricUnit(),
                    g.getTargetValue(), values, percents));
        }
        return out;
    }
}
