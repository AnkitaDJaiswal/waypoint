package app.waypoint.goals;

import java.time.LocalDate;
import java.util.List;

/** The shapes the goal screens receive. */
final class GoalViews {

    private GoalViews() {
    }

    record LifeAreaView(Long id, String name, String color, int sortOrder, boolean archived) {
        static LifeAreaView of(LifeArea a) {
            return new LifeAreaView(a.getId(), a.getName(), a.getColor(), a.getSortOrder(), a.isArchived());
        }
    }

    record GoalSummary(
            Long id, Long lifeAreaId, int year, String title, String metricUnit,
            double startValue, Double targetValue, double currentValue, Integer percent,
            LocalDate deadline, GoalStatus status, LocalDate statusDate, String abandonReason,
            int milestonesDone, int milestonesTotal) {
    }

    record MilestoneView(Long id, String title, LocalDate targetDate, int sortOrder, boolean done, LocalDate doneDate) {
        static MilestoneView of(Milestone m) {
            return new MilestoneView(m.getId(), m.getTitle(), m.getTargetDate(), m.getSortOrder(), m.isDone(), m.getDoneDate());
        }
    }

    record ProgressView(Long id, LocalDate date, ProgressKind kind, double amount, String note, double totalAfter) {
    }

    record GoalDetail(
            GoalSummary summary, String description, List<MilestoneView> milestones, List<ProgressView> progress) {
    }
}
