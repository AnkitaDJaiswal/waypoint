package app.waypoint.planning;

/**
 * In plain words: a task together with the number it carries on a list, such as "14. Mock interview". On the
 * Month Backlog the number is the task's place on the Backlog Tasks List and never changes, however the list is
 * sorted; in a week's Other Important Tasks it is simply its place in that box.
 */
record NumberedTask(int number, TaskView task) {
}
