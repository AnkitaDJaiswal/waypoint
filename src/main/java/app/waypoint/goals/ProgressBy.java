package app.waypoint.goals;

/**
 * In plain words: how a goal's percent is worked out. VALUE = how far from the start number to the target number;
 * MILESTONES = each milestone is an equal share (4 quarterly milestones = 25% each), with part credit for a
 * milestone that wasn't fully reached.
 */
public enum ProgressBy {
    VALUE, MILESTONES
}
