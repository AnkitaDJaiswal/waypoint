package app.waypoint.routines;

/**
 * In plain words: a score card, "done out of possible". For example 10 ticks out of 28 days that count.
 * Rest days are never in {@code possible}. Other modules (the Dashboard) receive it through {@link RoutinesApi}.
 *
 * @param done     days ticked
 * @param possible days that counted
 */
public record Tally(int done, int possible) {

    /** Nothing counted yet. */
    public static final Tally NONE = new Tally(0, 0);

    /** Adds two score cards together, for example two routines or two months. */
    public Tally plus(Tally other) {
        return new Tally(done + other.done, possible + other.possible);
    }

    /** Done as a whole-number percentage, or null when nothing counted (so the screen can show "–"). */
    public Integer rate() {
        return possible == 0 ? null : (int) Math.round(100.0 * done / possible);
    }
}
