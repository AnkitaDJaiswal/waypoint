/**
 * Planning: tasks and where they sit in time (a month's backlog, a week, a day), the week's top 5, the day's
 * top 3, and the day's rating and note.
 *
 * <p>How the module is laid out, from the outside in:
 * <ul>
 *   <li><b>Doors in:</b> {@link app.waypoint.planning.PlanningController} and
 *       {@link app.waypoint.planning.TasksController} for the screens, {@link app.waypoint.planning.PlanningApi}
 *       for other modules.</li>
 *   <li><b>Rules:</b> one service per job: page data, moves, priorities, reflections, and the task's own
 *       life (create, edit, delete).</li>
 *   <li><b>Storage:</b> {@link app.waypoint.planning.TaskRepository}, {@link app.waypoint.planning.Priorities}
 *       and {@link app.waypoint.planning.DayJournal}.</li>
 * </ul>
 * Only {@code PlanningApi}, {@code Calendar} and {@code TaskStatus} are public; everything else is private to
 * this module, and {@code ModularityTests} fails the build if another module reaches inside.
 */
@org.springframework.modulith.ApplicationModule(displayName = "Planning")
package app.waypoint.planning;
