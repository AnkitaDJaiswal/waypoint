package app.waypoint.health;

import app.waypoint.goals.GoalsApi;
import app.waypoint.goals.GoalsApi.GoalCard;
import app.waypoint.goals.GoalsApi.MilestoneCard;
import app.waypoint.goals.Pace;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * In plain words: builds the read-only "Health Goals" tab: the year's Health goals (same order as Annual Goals)
 * and the four numbers at the top: overall percent, goals on track, milestones met, and the next milestone.
 */
@Service
@Transactional(readOnly = true)
class HealthGoalsReader {

    private final GoalsApi goals;
    private final Clock clock;

    HealthGoalsReader(GoalsApi goals, Clock clock) {
        this.goals = goals;
        this.clock = clock;
    }

    record NextMilestone(String goalTitle, String title, LocalDate targetDate) {
    }

    record GoalsTab(int year, Integer percent, int expectedPercent, int onTrack, int withPace, int milestonesMet,
                    int milestonesTotal, NextMilestone next, List<GoalCard> goals) {
    }

    GoalsTab year(int year) {
        LocalDate today = LocalDate.now(clock);
        List<GoalCard> cards = goals.goalsInArea(year, HealthMonthReader.AREA);
        List<Integer> percents = cards.stream().map(GoalCard::percent).filter(Objects::nonNull).toList();
        Integer percent = percents.isEmpty() ? null
                : (int) Math.round(percents.stream().mapToInt(Integer::intValue).average().orElse(0));
        int withPace = (int) cards.stream().filter(c -> c.pace() != null).count();
        int onTrack = (int) cards.stream().filter(c -> c.pace() == Pace.ON_TRACK || c.pace() == Pace.AHEAD).count();
        int met = (int) cards.stream().flatMap(c -> c.milestones().stream()).filter(MilestoneCard::met).count();
        int total = cards.stream().mapToInt(c -> c.milestones().size()).sum();
        NextMilestone next = cards.stream()
                .flatMap(c -> c.milestones().stream().filter(m -> !m.met() && m.targetDate() != null
                        && !m.targetDate().isBefore(today)).map(m -> new NextMilestone(c.title(), m.title(), m.targetDate())))
                .min(Comparator.comparing(NextMilestone::targetDate)).orElse(null);
        int expected = cards.isEmpty() ? 0 : cards.getFirst().expectedPercent();
        return new GoalsTab(year, percent, expected, onTrack, withPace, met, total, next, cards);
    }
}
