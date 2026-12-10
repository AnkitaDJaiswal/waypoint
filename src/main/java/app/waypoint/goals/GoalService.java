package app.waypoint.goals;

import app.waypoint.goals.GoalViews.GoalDetail;
import app.waypoint.goals.GoalViews.GoalSummary;
import app.waypoint.goals.GoalViews.MilestoneView;
import app.waypoint.goals.GoalViews.ProgressView;
import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class GoalService {

    private final GoalRepository goals;
    private final MilestoneRepository milestones;
    private final ProgressEntryRepository progress;
    private final LifeAreaRepository areas;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    GoalService(GoalRepository goals, MilestoneRepository milestones, ProgressEntryRepository progress,
            LifeAreaRepository areas, ApplicationEventPublisher events, Clock clock) {
        this.goals = goals;
        this.milestones = milestones;
        this.progress = progress;
        this.areas = areas;
        this.events = events;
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
        return list.stream()
                .map(g -> summarize(g, ms.getOrDefault(g.getId(), List.of()), ps.getOrDefault(g.getId(), List.of())))
                .toList();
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
        return new GoalDetail(summarize(g, ms, ps), g.getDescription(),
                ms.stream().map(MilestoneView::of).toList(), history);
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

    MilestoneView addMilestone(long goalId, String title, LocalDate targetDate) {
        find(goalId);
        int next = milestones.findByGoalIdOrderBySortOrderAscIdAsc(goalId).size();
        return MilestoneView.of(milestones.save(new Milestone(goalId, requireText(title), targetDate, next)));
    }

    MilestoneView updateMilestone(long id, String title, LocalDate targetDate) {
        Milestone m = findMilestone(id);
        m.update(requireText(title), targetDate);
        return MilestoneView.of(m);
    }

    MilestoneView setMilestoneDone(long id, boolean done) {
        Milestone m = findMilestone(id);
        m.markDone(done, today());
        return MilestoneView.of(m);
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

    // --- helpers ---

    private GoalSummary summarize(Goal g, List<Milestone> ms, List<ProgressEntry> ps) {
        double current = GoalProgress.currentValue(g.getStartValue(), ps);
        int done = (int) ms.stream().filter(Milestone::isDone).count();
        return new GoalSummary(g.getId(), g.getLifeAreaId(), g.getYear(), g.getTitle(), g.getMetricUnit(),
                g.getStartValue(), g.getTargetValue(), current,
                GoalProgress.percent(g.getStartValue(), g.getTargetValue(), current),
                g.getDeadline(), g.getStatus(), g.getStatusDate(), g.getAbandonReason(), done, ms.size());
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
