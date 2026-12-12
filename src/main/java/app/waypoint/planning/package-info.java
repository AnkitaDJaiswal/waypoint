/**
 * In plain words: Planning looks after tasks and where they sit in time (a month's backlog, a week, a day),
 * the month's Top 3 Goals, the week's top 5, the day's top 3, and the "How was your day / month?" diary.
 *
 * <p>How the module is laid out, from the outside in:
 * <ul>
 *   <li><b>Doors in:</b> {@link app.waypoint.planning.PlanningController},
 *       {@link app.waypoint.planning.TasksController} and {@link app.waypoint.planning.MonthGoalsController} for
 *       the screens, {@link app.waypoint.planning.PlanningApi} for other modules.</li>
 *   <li><b>Rules:</b> one service per job: page data, moves, priorities, the diary, monthly goals, and the
 *       task's own life (create, edit, delete).</li>
 *   <li><b>Storage:</b> {@link app.waypoint.planning.TaskRepository}, {@link app.waypoint.planning.Priorities},
 *       {@link app.waypoint.planning.MonthGoals}, {@link app.waypoint.planning.DayJournal} and
 *       {@link app.waypoint.planning.MonthJournal}.</li>
 * </ul>
 * Only {@code PlanningApi}, {@code Calendar} and {@code TaskStatus} are public; everything else is private to
 * this module, and {@code ModularityTests} fails the build if another module reaches inside.
 */
@org.springframework.modulith.ApplicationModule(displayName = "Planning")
package app.waypoint.planning;
