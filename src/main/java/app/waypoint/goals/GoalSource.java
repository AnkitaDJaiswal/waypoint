package app.waypoint.goals;

/**
 * In plain words: where a goal's number comes from. ENTRIES = typed on the goal page; ROUTINE = the count of a
 * routine's ticks this year; WEIGHT and WAIST = the monthly body check-in on My Health; REVIEWS = one for each
 * saved monthly health review.
 */
public enum GoalSource {
    ENTRIES, ROUTINE, WEIGHT, WAIST, REVIEWS
}
