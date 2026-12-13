package app.waypoint.planning;

/**
 * In plain words: what sort of thing a task is.
 *
 * <ul>
 *   <li>{@code TASK}: planned work. It belongs to a month, can go into a week and a day, and can be a priority.</li>
 *   <li>{@code ACTIVITY}: a small day-to-day activity, such as laundry or paying a bill. It lives only on its
 *       day (the Today page's "Day-to-Day Activities" card), is never a priority, and is left out of the
 *       Month Planner so the month's list stays about real work.</li>
 * </ul>
 */
public enum TaskKind {
    TASK, ACTIVITY
}
