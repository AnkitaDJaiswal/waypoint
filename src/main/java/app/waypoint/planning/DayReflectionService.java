package app.waypoint.planning;

import java.time.Clock;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The "How was your day?" part of the Today page: the star rating and the one-line note.
 *
 * <p>In plain words: this class holds the one rule about reflections (you can't rate or describe a day that
 * hasn't started yet) and leaves the saving itself to {@link DayJournal}.
 */
@Service
@Transactional
class DayReflectionService {

    private final DayJournal journal;
    private final PlanningViewService views;
    private final Clock clock;

    DayReflectionService(DayJournal journal, PlanningViewService views, Clock clock) {
        this.journal = journal;
        this.views = views;
        this.clock = clock;
    }

    /** Rates a day from 1 to 5 stars, or clears the rating when {@code stars} is null. */
    DayView rate(LocalDate day, Integer stars) {
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("You can rate a day once it has started");
        }
        journal.setRating(day, stars);
        return views.day(day);
    }

    /** Saves the one line about a day; blank text clears it. */
    DayView note(LocalDate day, String text) {
        if (day.isAfter(LocalDate.now(clock))) {
            throw new IllegalArgumentException("You can write about a day once it has started");
        }
        journal.setNote(day, text);
        return views.day(day);
    }
}
