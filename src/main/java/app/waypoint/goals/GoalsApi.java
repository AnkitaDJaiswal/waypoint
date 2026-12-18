package app.waypoint.goals;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** What other modules (the dashboard, the vision board, the Month Planner) may read about goals. */
@Component
@Transactional(readOnly = true)
public class GoalsApi {

    private final GoalRepository goals;
    private final MilestoneRepository milestones;
    private final ProgressEntryRepository progress;
    private final LifeAreaRepository areas;
    private final GoalService service;

    GoalsApi(GoalRepository goals, MilestoneRepository milestones, ProgressEntryRepository progress,
            LifeAreaRepository areas, GoalService service) {
        this.goals = goals;
        this.milestones = milestones;
        this.progress = progress;
        this.areas = areas;
        this.service = service;
    }

    /** A milestone together with the annual goal it belongs to (for monthly goals linked to it). */
    public record MilestoneRef(long id, String title, boolean done, long goalId, String goalTitle, long lifeAreaId) {
    }

    /** An active annual goal and its milestones that are not done yet, to pick from on the Month Planner. */
    public record OpenGoal(long id, String title, long lifeAreaId, List<MilestoneRef> openMilestones) {
    }

    /** The milestones with these ids (missing ones are left out), each with its goal. */
    public List<MilestoneRef> milestones(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Milestone> found = milestones.findAllById(ids);
        Map<Long, Goal> byId = goals.findAllById(found.stream().map(Milestone::getGoalId).distinct().toList()).stream()
                .collect(Collectors.toMap(Goal::getId, g -> g));
        return found.stream().filter(m -> byId.containsKey(m.getGoalId()))
                .map(m -> ref(m, byId.get(m.getGoalId()))).toList();
    }

    /** This year's active goals with their unfinished milestones, in the same order as the Annual Goals page. */
    public List<OpenGoal> openMilestones(int year) {
        List<Goal> active = goals.findByYearOrderBySortOrderAscIdAsc(year).stream()
                .filter(g -> g.getStatus() == GoalStatus.ACTIVE).toList();
        Map<Long, List<Milestone>> byGoal = milestones.findByGoalIdIn(active.stream().map(Goal::getId).toList()).stream()
                .collect(Collectors.groupingBy(Milestone::getGoalId));
        return active.stream().map(g -> new OpenGoal(g.getId(), g.getTitle(), g.getLifeAreaId(),
                byGoal.getOrDefault(g.getId(), List.of()).stream().filter(m -> !m.isDone())
                        .sorted(Comparator.comparingInt(Milestone::getSortOrder).thenComparing(Milestone::getId))
                        .map(m -> ref(m, g)).toList())).toList();
    }

    private static MilestoneRef ref(Milestone m, Goal g) {
        return new MilestoneRef(m.getId(), m.getTitle(), m.isDone(), g.getId(), g.getTitle(), g.getLifeAreaId());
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

    // --- My Health page ---

    /** A goal with its report card, as the My Health page shows it (read only). */
    public record GoalCard(long id, String title, String unit, double start, Double target, double current,
            Integer percent, int expectedPercent, Pace pace, String status, ProgressBy progressBy, GoalSource source,
            List<MilestoneCard> milestones) {
    }

    /** A milestone with its part credit (0..1) and whether it is fully met. */
    public record MilestoneCard(long id, String title, LocalDate targetDate, Double targetValue, double credit,
            boolean met) {
    }

    /** The year's goals in one life area (by name, e.g. "Health"), in the Annual Goals order, with report cards. */
    public List<GoalCard> goalsInArea(int year, String areaName) {
        return goalsInArea(year, areaName, null);
    }

    /** The same, with each report card as it stood on {@code asOf} (null = today). */
    public List<GoalCard> goalsInArea(int year, String areaName, LocalDate asOf) {
        List<Long> areaIds = areas.findAllByOrderBySortOrderAscIdAsc().stream()
                .filter(a -> a.getName().equalsIgnoreCase(areaName)).map(LifeArea::getId).toList();
        List<Goal> list = goals.findByYearOrderBySortOrderAscIdAsc(year).stream()
                .filter(g -> areaIds.contains(g.getLifeAreaId())).toList();
        List<Long> ids = list.stream().map(Goal::getId).toList();
        Map<Long, List<Milestone>> ms = milestones.findByGoalIdIn(ids).stream()
                .collect(Collectors.groupingBy(Milestone::getGoalId));
        Map<Long, List<ProgressEntry>> ps = progress.findByGoalIdInOrderByEntryDateAscIdAsc(ids).stream()
                .collect(Collectors.groupingBy(ProgressEntry::getGoalId));
        return list.stream().map(g -> {
            List<Milestone> gm = ms.getOrDefault(g.getId(), List.of()).stream()
                    .sorted(Comparator.comparingInt(Milestone::getSortOrder).thenComparing(Milestone::getId)).toList();
            List<ProgressEntry> gp = ps.getOrDefault(g.getId(), List.of());
            GoalScore.Result r = asOf == null ? service.score(g, gm, gp) : service.score(g, gm, gp, asOf);
            return new GoalCard(g.getId(), g.getTitle(), g.getMetricUnit(), g.getStartValue(), g.getTargetValue(),
                    r.current(), r.percent(), r.expected(), g.getStatus() == GoalStatus.ACTIVE ? r.pace() : null,
                    g.getStatus().name(), g.getProgressBy(), g.getSource(),
                    gm.stream().map(m -> new MilestoneCard(m.getId(), m.getTitle(), m.getTargetDate(), m.getTargetValue(),
                            r.credits().getOrDefault(m.getId(), 0.0), r.met(m))).toList());
        }).toList();
    }

    /** New order for some goals of a year; the other goals keep their places. */
    @Transactional
    public void reorder(int year, List<Long> goalIds) {
        service.reorder(year, goalIds);
    }

    /** The year's active goals whose number comes from this source (e.g. WEIGHT goals fed by the check-in). */
    public List<Long> goalsFedBy(int year, GoalSource source) {
        return goals.findByYearOrderBySortOrderAscIdAsc(year).stream()
                .filter(g -> g.getStatus() == GoalStatus.ACTIVE && g.getSource() == source).map(Goal::getId).toList();
    }

    /** Sets a goal's number on a day (a check-in weight). Saving again for the same day and note replaces it. */
    @Transactional
    public void setValue(long goalId, LocalDate day, double value, String note) {
        service.record(goalId, day, ProgressKind.SET, value, note);
    }

    /** Adds one to a goal on a day (a saved review). Saving again for the same day and note doesn't add twice. */
    @Transactional
    public void countOnce(long goalId, LocalDate day, String note) {
        service.record(goalId, day, ProgressKind.ADD, 1, note);
    }
}
