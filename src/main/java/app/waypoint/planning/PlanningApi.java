package app.waypoint.planning;

import java.time.LocalDate;
import org.springframework.stereotype.Component;

/** What other modules may ask of planning. */
@Component
public class PlanningApi {

    private final TaskService tasks;

    PlanningApi(TaskService tasks) {
        this.tasks = tasks;
    }

    /**
     * Creates a task in a month backlog, or on a day when {@code plannedDate} is given.
     *
     * @return the new task's id
     */
    public long createTask(String title, Long lifeAreaId, String backlogMonth, LocalDate plannedDate) {
        return tasks.create(title, null, lifeAreaId, backlogMonth, plannedDate).id();
    }
}
