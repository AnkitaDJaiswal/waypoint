package app.waypoint.planning;

import java.time.LocalDate;
import org.springframework.stereotype.Component;

/**
 * In plain words: the one door other modules may use to ask Planning for something.
 *
 * <p>Other modules can't reach inside Planning and change its tables. If they need a task
 * created (the Brain dump module does, when you turn a thought into a task), they ask here. Keeping this door
 * small means Planning can change its insides freely without breaking anyone.
 */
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
    public long createTask(String title, Long lifeAreaId, String planMonth, LocalDate plannedDate) {
        return tasks.create(title, null, lifeAreaId, planMonth, plannedDate, TaskKind.TASK).id();
    }
}
