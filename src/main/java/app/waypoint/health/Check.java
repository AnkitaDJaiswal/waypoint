package app.waypoint.health;

import java.time.LocalTime;
import java.time.format.DateTimeParseException;

/** In plain words: small shared checks for typed-in values, each with a message the owner can understand. */
final class Check {

    private Check() {
    }

    /** Throws when a number (if given) is outside [min, max]. */
    static void range(String name, Integer value, int min, int max) {
        if (value != null && (value < min || value > max)) {
            throw new IllegalArgumentException(name + " must be between " + min + " and " + max);
        }
    }

    /** Returns the time as "HH:mm", null for blank, or throws for text that isn't a time. */
    static String time(String name, String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return LocalTime.parse(text.strip()).withSecond(0).toString();
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(name + " must be a time such as 06:30");
        }
    }
}
