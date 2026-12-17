package app.waypoint.routines;

/**
 * In plain words: one routine's health-habit settings: is it shown on My Health, and how often should it be done.
 *
 * @param onHealth true when the routine shows in My Health's Habits card
 * @param per      daily, weekly or monthly
 * @param times    how many times per {@code per} (always 1 for daily)
 */
record HabitSetting(boolean onHealth, HabitPeriod per, int times) {

    static final HabitSetting NONE = new HabitSetting(false, HabitPeriod.DAY, 1);
}
