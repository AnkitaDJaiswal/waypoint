package app.waypoint.goals;

import app.waypoint.goals.GoalViews.GoalDetail;
import app.waypoint.goals.GoalViews.GoalSummary;
import app.waypoint.goals.GoalViews.MilestoneView;
import app.waypoint.goals.GoalViews.ProgressView;
import app.waypoint.routines.RoutinesApi;
import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: the rules for yearly goals and their milestones: create, change, finish, log progress, and
 * work out each goal's report card ({@link GoalScore}). A goal fed by a routine asks Routines for its tick count.
 */
@Service
@Transactional
class GoalService {

    private final GoalRepository goals;
    private final MilestoneRepository milestones;
    private final ProgressEntryRepository progress;
    private final LifeAreaRepository areas;
    private final ApplicationEventPublisher events;
    private final RoutinesApi routines;
    private final Clock clock;

    GoalService(GoalRepository goals, MilestoneRepository milestones, ProgressEntryRepository progress,
            LifeAreaRepository areas, ApplicationEventPublisher events, RoutinesApi routines, Clock clock) {
        this.goals = goals;
        this.milestones = milestones;
        this.progress = progress;
        this.areas = areas;
        this.events = events;
        this.routines = routines;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<GoalSummary> goalsForYear(int year) {
        List<Goal> list = goals.findByYearOrderBySortOrderAscIdAsc(year);
        List<Long> ids = list.stream().map(Goal::getId).toList();
        Map<Long, List<Milestone>> ms = milestones.findByGoalIdIn(ids).stream()
                .collect(Collectors.groupingBy(Milestone::getGoalId));
        Map<Long, List<ProgressEntry>> ps = progress.findByGoalIdInOrderByEntryDateAscIdAsc(ids).stream()
                .collect(Collectors.groupingBy(ProgressEntry::getGoalId));
        return list.stream().map(g -> {
            List<Milestone> gm = sorted(ms.getOrDefault(g.getId(), List.of()));
            return summarize(g, gm, score(g, gm, ps.getOrDefault(g.getId(), List.of())));
        }).toList();
    }

    @Transactional(readOnly = true)
    List<Integer> yearsWithGoals() {
        return goals.findYears();
    }

    @Transactional(readOnly = true)
    GoalDetail detail(long id) {
        Goal g = find(id);
        List<Milestone> ms = milestones.findByGoalIdOrderBySortOrderAscIdAsc(id);
        List<ProgressEntry> ps = progress.findByGoalIdOrderByEntryDateAscIdAsc(id);
        List<ProgressView> history = new ArrayList<>();
        double running = g.getStartValue();
        for (ProgressEntry e : ps) {
            running = e.getKind() == ProgressKind.SET ? e.getAmount() : running + e.getAmount();
            history.add(new ProgressView(e.getId(), e.getEntryDate(), e.getKind(), e.getAmount(), e.getNote(), running));
        }
        GoalScore.Result score = score(g, ms, ps);
        return new GoalDetail(summarize(g, ms, score), g.getDescription(),
                ms.stream().map(m -> MilestoneView.of(m, score)).toList(), history);
    }

    GoalDetail create(GoalDetails details) {
        requireArea(details.lifeAreaId());
        Goal g = goals.save(new Goal(details));
        return detail(g.getId());
    }

    GoalDetail update(long id, GoalDetails details) {
        requireArea(details.lifeAreaId());
        find(id).update(details);
        return detail(id);
    }

    GoalDetail complete(long id) {
        find(id).complete(today());
        return detail(id);
    }

    GoalDetail abandon(long id, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Please give a short reason for abandoning this goal");
        }
        find(id).abandon(today(), reason);
        return detail(id);
    }

    GoalDetail reopen(long id) {
        find(id).reopen();
        return detail(id);
    }

    void delete(long id) {
        Goal g = find(id);
        List<Long> milestoneIds = milestones.findByGoalIdOrderBySortOrderAscIdAsc(id).stream()
                .map(Milestone::getId).toList();
        milestones.deleteAllById(milestoneIds);
        progress.deleteAll(progress.findByGoalIdOrderByEntryDateAscIdAsc(id));
        goals.delete(g);
        if (!milestoneIds.isEmpty()) {
            events.publishEvent(new MilestonesRemoved(milestoneIds));
        }
    }

    // --- milestones ---

    MilestoneView addMilestone(long goalId, String title, LocalDate targetDate, Double targetValue) {
        find(goalId);
        int next = milestones.findByGoalIdOrderBySortOrderAscIdAsc(goalId).size();
        Milestone m = new Milestone(goalId, requireText(title), targetDate, next);
        m.setTargetValue(targetValue);
        return view(milestones.save(m));
    }

    MilestoneView updateMilestone(long id, String title, LocalDate targetDate, Double targetValue) {
        Milestone m = findMilestone(id);
        m.update(requireText(title), targetDate);
        m.setTargetValue(targetValue);
        return view(m);
    }

    MilestoneView setMilestoneDone(long id, boolean done) {
        Milestone m = findMilestone(id);
        m.markDone(done, today());
        return view(m);
    }

    void moveMilestone(long id, int direction) {
        Milestone m = findMilestone(id);
        List<Milestone> siblings = new ArrayList<>(milestones.findByGoalIdOrderBySortOrderAscIdAsc(m.getGoalId()));
        int from = siblings.indexOf(m);
        int to = from + Integer.signum(direction);
        if (to < 0 || to >= siblings.size()) {
            return;
        }
        siblings.add(to, siblings.remove(from));
        for (int i = 0; i < siblings.size(); i++) {
            siblings.get(i).setSortOrder(i);
        }
    }

    void deleteMilestone(long id) {
        milestones.delete(findMilestone(id));
        events.publishEvent(new MilestonesRemoved(List.of(id)));
    }

    @Transactional(readOnly = true)
    List<GoalsController.MilestoneContext> milestoneContext(List<Long> ids) {
        List<Milestone> ms = milestones.findAllById(ids);
        Map<Long, Goal> byId = goals.findAllById(ms.stream().map(Milestone::getGoalId).distinct().toList()).stream()
                .collect(Collectors.toMap(Goal::getId, g -> g));
        return ms.stream()
                .map(m -> {
                    Goal g = byId.get(m.getGoalId());
                    return new GoalsController.MilestoneContext(m.getId(), m.getTitle(), g.getId(), g.getTitle(), g.getLifeAreaId());
                })
                .toList();
    }

    // --- progress ---

    GoalDetail logProgress(long goalId, LocalDate date, ProgressKind kind, double amount, String note) {
        find(goalId);
        progress.save(new ProgressEntry(goalId, date == null ? today() : date, kind, amount, note));
        return detail(goalId);
    }

    GoalDetail deleteProgress(long entryId) {
        ProgressEntry e = progress.findById(entryId).orElseThrow(() -> new NotFoundException("Progress entry", entryId));
        progress.delete(e);
        return detail(e.getGoalId());
    }

    /**
     * Saves a new order for some goals of a year (e.g. only the Health ones): the places these goals had in the
     * year's full list are filled again in the new order, so the others don't move.
     */
    void reorder(int year, List<Long> goalIds) {
        List<Goal> full = goals.findByYearOrderBySortOrderAscIdAsc(year);
        List<Long> fullIds = full.stream().map(Goal::getId).toList();
        if (new HashSet<>(goalIds).size() != goalIds.size() || !fullIds.containsAll(goalIds)) {
            throw new IllegalArgumentException("The new order must list goals of this year once each");
        }
        Map<Long, Goal> byId = full.stream().collect(Collectors.toMap(Goal::getId, g -> g));
        int next = 0;
        for (int i = 0; i < full.size(); i++) {
            Goal place = full.get(i);
            Goal g = goalIds.contains(place.getId()) ? byId.get(goalIds.get(next++)) : place;
            g.setSortOrder(i);
        }
    }

    /**
     * Writes a number another page measured (a check-in weight, a saved review). An earlier entry from the same
     * page on the same day ({@code note} names it) is replaced, so saving twice never counts twice.
     */
    void record(long goalId, LocalDate date, ProgressKind kind, double amount, String note) {
        find(goalId);
        progress.findByGoalIdOrderByEntryDateAscIdAsc(goalId).stream()
                .filter(e -> e.getEntryDate().equals(date) && Objects.equals(e.getNote(), note))
                .forEach(progress::delete);
        progress.save(new ProgressEntry(goalId, date, kind, amount, note));
    }

    // --- helpers ---

    /** The report card of one goal (its milestones in screen order). */
    GoalScore.Result score(Goal g, List<Milestone> ms, List<ProgressEntry> ps) {
        return score(g, ms, ps, today());
    }

    /** The report card as it stood on a day (for "how much did this goal move in January?"). */
    GoalScore.Result score(Goal g, List<Milestone> ms, List<ProgressEntry> ps, LocalDate asOf) {
        return GoalScore.of(g, sorted(ms), valueAt(g, ps), asOf);
    }

    /**
     * How to read a goal's number on any day. A routine-fed goal counts that routine's ticks from 1 January of
     * the goal's year; every other goal replays its entries up to that day.
     */
    private Function<LocalDate, Double> valueAt(Goal g, List<ProgressEntry> ps) {
        if (g.getSource() == GoalSource.ROUTINE && g.getSourceRoutineId() != null) {
            LocalDate jan1 = LocalDate.of(g.getYear(), 1, 1);
            return day -> g.getStartValue() + routines.ticksBetween(g.getSourceRoutineId(), jan1, day);
        }
        // Today (or the year's end) counts every entry, even one dated ahead; earlier days replay up to that day.
        LocalDate today = today();
        LocalDate yearEnd = LocalDate.of(g.getYear(), 12, 31);
        return day -> GoalProgress.currentValue(g.getStartValue(), !day.isBefore(today) || !day.isBefore(yearEnd) ? ps
                : ps.stream().filter(e -> !e.getEntryDate().isAfter(day)).toList());
    }

    private GoalSummary summarize(Goal g, List<Milestone> ms, GoalScore.Result score) {
        int met = (int) ms.stream().filter(score::met).count();
        return new GoalSummary(g.getId(), g.getLifeAreaId(), g.getYear(), g.getTitle(), g.getMetricUnit(),
                g.getStartValue(), g.getTargetValue(), score.current(), score.percent(),
                g.getDeadline(), g.getStatus(), g.getStatusDate(), g.getAbandonReason(), met, ms.size(),
                g.getProgressBy(), g.getSource(), g.getSourceRoutineId(), score.expected(),
                g.getStatus() == GoalStatus.ACTIVE ? score.pace() : null);
    }

    private MilestoneView view(Milestone m) {
        Goal g = find(m.getGoalId());
        List<Milestone> ms = milestones.findByGoalIdOrderBySortOrderAscIdAsc(g.getId());
        return MilestoneView.of(m, score(g, ms, progress.findByGoalIdOrderByEntryDateAscIdAsc(g.getId())));
    }

    private static List<Milestone> sorted(List<Milestone> ms) {
        return ms.stream().sorted(Comparator.comparingInt(Milestone::getSortOrder).thenComparing(Milestone::getId)).toList();
    }

    private Goal find(long id) {
        return goals.findById(id).orElseThrow(() -> new NotFoundException("Goal", id));
    }

    private Milestone findMilestone(long id) {
        return milestones.findById(id).orElseThrow(() -> new NotFoundException("Milestone", id));
    }

    private void requireArea(Long areaId) {
        if (areaId == null || !areas.existsById(areaId)) {
            throw new IllegalArgumentException("Unknown life area");
        }
    }

    private static String requireText(String s) {
        if (s == null || s.isBlank()) {
            throw new IllegalArgumentException("Title is required");
        }
        return s;
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
