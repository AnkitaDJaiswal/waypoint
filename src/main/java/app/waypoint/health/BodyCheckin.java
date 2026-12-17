package app.waypoint.health;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * In plain words: the monthly body check-in, usually on the 1st: weight and a few tape measurements.
 * Every measure is optional, so she can skip one she didn't take.
 */
record BodyCheckin(LocalDate day, BigDecimal weightKg, BigDecimal waistCm, BigDecimal hipsCm, BigDecimal armsCm,
                   BigDecimal thighsCm, String note) {

    BodyCheckin {
        if (day == null) {
            throw new IllegalArgumentException("Pick the day of the check-in");
        }
        between("Weight", weightKg, 20, 400);
        between("Waist", waistCm, 20, 300);
        between("Hips", hipsCm, 20, 300);
        between("Arms", armsCm, 5, 100);
        between("Thighs", thighsCm, 10, 150);
        note = note == null || note.isBlank() ? null : note.strip();
    }

    private static void between(String name, BigDecimal v, int min, int max) {
        if (v != null && (v.compareTo(BigDecimal.valueOf(min)) < 0 || v.compareTo(BigDecimal.valueOf(max)) > 0)) {
            throw new IllegalArgumentException(name + " must be between " + min + " and " + max);
        }
    }
}
