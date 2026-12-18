package app.waypoint.planning;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * In plain words: the three ways to look at the Month Backlog ("Sort: List Order | Status | Week"). Each one
 * knows how to cut the numbered list into columns. This is the <b>Strategy pattern</b> written as an enum: adding
 * a fourth way to sort means adding one constant here, and nothing else has to change (open/closed principle).
 *
 * <p>Whatever the sort, a task keeps the number it has on the Backlog Tasks List, so "14" is the same task in
 * every view, just like in the notebook.
 */
enum BacklogSort {

    /** The notebook itself: one column with every task in the order it was written. */
    LIST {
        @Override
        List<BacklogBoard.Column> columns(List<NumberedTask> list, List<String> monthWeeks) {
            return List.of(new BacklogBoard.Column("ALL", "Backlog Tasks List", "", list));
        }
    },

    /** One column per status: To Do, In Progress, Done, Cancelled (an empty status still gets its column). */
    STATUS {
        @Override
        List<BacklogBoard.Column> columns(List<NumberedTask> list, List<String> monthWeeks) {
            return Arrays.stream(TaskStatus.values())
                    .map(s -> new BacklogBoard.Column(s.name(), label(s), "",
                            list.stream().filter(n -> n.task().status() == s).toList()))
                    .toList();
        }
    },

    /** One column per week that holds tasks of the list, in week order, then "Not Planned Yet". */
    WEEK {
        @Override
        List<BacklogBoard.Column> columns(List<NumberedTask> list, List<String> monthWeeks) {
            List<String> used = list.stream().map(n -> n.task().plannedWeek()).filter(Objects::nonNull)
                    .distinct().sorted().toList();
            List<BacklogBoard.Column> columns = new ArrayList<>();
            for (String week : used) {
                int index = monthWeeks.indexOf(week);
                WeekRef ref = WeekRef.of(week);
                String title = index >= 0 ? "Week " + (index + 1) : week;
                String subtitle = SHORT.format(ref.start()) + " to " + SHORT.format(ref.end());
                columns.add(new BacklogBoard.Column(week, title, subtitle,
                        list.stream().filter(n -> week.equals(n.task().plannedWeek())).toList()));
            }
            columns.add(new BacklogBoard.Column("NOT_PLANNED", "Not Planned Yet", "",
                    list.stream().filter(n -> n.task().plannedWeek() == null).toList()));
            return columns;
        }
    };

    /** "14 Dec", for the week column headings. */
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);

    /**
     * Cuts the list into columns.
     *
     * @param list       the whole Backlog Tasks List, numbered, in list order
     * @param monthWeeks the month's weeks, first to last, so a week can be called "Week 3"
     */
    abstract List<BacklogBoard.Column> columns(List<NumberedTask> list, List<String> monthWeeks);

    /** The words the screens use for a status. */
    static String label(TaskStatus status) {
        return switch (status) {
            case OPEN -> "To Do";
            case IN_PROGRESS -> "In Progress";
            case DONE -> "Done";
            case DROPPED -> "Cancelled";
        };
    }

    /** Reads "status" or "STATUS"; anything else (or nothing) means the plain list. */
    static BacklogSort named(String name) {
        if (name == null || name.isBlank()) {
            return LIST;
        }
        try {
            return valueOf(name.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Sort by LIST, STATUS or WEEK");
        }
    }
}
