package app.waypoint.planning;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** A task keeps its month, week and day in step whichever way it moves. Plain unit tests: no database. */
class TaskTests {

    private static Task inBacklog(String month) {
        return new Task("Run 5 km", null, null, month, 0);
    }

    @Test
    void puttingATaskOnADayFillsInItsWeekAndMonth() {
        Task task = inBacklog("2027-01");
        task.planForDay(LocalDate.of(2027, 2, 2));
        assertThat(task.getPlannedWeek()).isEqualTo("2027-W05");
        assertThat(task.getBacklogMonth()).isEqualTo("2027-02");
    }

    @Test
    void aWeekThatCrossesMonthsGivesTheMonthOfItsThursday() {
        Task task = inBacklog("2027-01");
        task.planForDay(LocalDate.of(2027, 2, 1)); // Monday 1 Feb; that week's Thursday is 4 Feb
        assertThat(task.getBacklogMonth()).isEqualTo("2027-02");
        Task early = inBacklog("2027-01");
        early.planForDay(LocalDate.of(2026, 12, 31)); // Thursday 31 Dec 2026, in ISO week 2026-W53
        assertThat(early.getPlannedWeek()).isEqualTo("2026-W53");
        assertThat(early.getBacklogMonth()).isEqualTo("2026-12");
    }

    @Test
    void movingToAnotherWeekClearsADayOutsideIt() {
        Task task = inBacklog("2027-01");
        task.planForDay(LocalDate.of(2027, 1, 19));
        task.planForWeek("2027-W04");
        assertThat(task.getPlannedDate()).isNull();
        assertThat(task.getPlannedWeek()).isEqualTo("2027-W04");
    }

    @Test
    void movingToItsOwnWeekKeepsTheDay() {
        Task task = inBacklog("2027-01");
        task.planForDay(LocalDate.of(2027, 1, 19));
        task.planForWeek("2027-W03");
        assertThat(task.getPlannedDate()).isEqualTo(LocalDate.of(2027, 1, 19));
    }

    @Test
    void backToBacklogClearsWeekAndDayAndBringsOldTasksForward() {
        Task task = inBacklog("2026-11");
        task.planForDay(LocalDate.of(2026, 11, 10));
        task.backToBacklog("2027-01");
        assertThat(task.getPlannedWeek()).isNull();
        assertThat(task.getPlannedDate()).isNull();
        assertThat(task.getBacklogMonth()).isEqualTo("2027-01");
    }

    @Test
    void doneRecordsTheDayAndReopeningClearsIt() {
        Task task = inBacklog("2027-01");
        task.setStatus(TaskStatus.DONE, LocalDate.of(2027, 1, 19));
        assertThat(task.getDoneDate()).isEqualTo(LocalDate.of(2027, 1, 19));
        task.setStatus(TaskStatus.OPEN, LocalDate.of(2027, 1, 20));
        assertThat(task.getDoneDate()).isNull();
    }

    @Test
    void aTaskNewToADayGoesToTheEnd() {
        Task task = inBacklog("2027-01");
        task.planForDay(LocalDate.of(2027, 1, 19));
        task.setDayOrder(0);
        task.planForDay(LocalDate.of(2027, 1, 19)); // same day: keeps its place
        assertThat(task.getDayOrder()).isZero();
        task.planForDay(LocalDate.of(2027, 1, 20)); // new day: last place
        assertThat(task.getDayOrder()).isEqualTo(Task.END);
    }
}
