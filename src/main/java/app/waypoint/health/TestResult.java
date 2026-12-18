package app.waypoint.health;

import java.math.BigDecimal;
import java.time.LocalDate;

/** In plain words: one test result from a lab or a check-up, for example "Vitamin D 32 ng/mL" on 10 January. */
record TestResult(Long id, LocalDate day, String name, BigDecimal value, String unit, String note) {

    TestResult {
        if (day == null || name == null || name.isBlank() || value == null) {
            throw new IllegalArgumentException("A test result needs a day, a name and a value");
        }
        name = name.strip();
        unit = unit == null || unit.isBlank() ? null : unit.strip();
        note = note == null || note.isBlank() ? null : note.strip();
    }
}
