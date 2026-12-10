package app.waypoint.vision;

import app.waypoint.goals.GoalsApi;
import app.waypoint.system.NotFoundException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** One vision board per year. Each tile usually stands for one goal, with an affirmation and a picture. */
@Service
@Transactional
class VisionService {

    static final Set<String> SIZES = Set.of("S", "M", "L", "T");

    private final JdbcTemplate jdbc;
    private final GoalsApi goals;
    private final VisionImages images;

    VisionService(JdbcTemplate jdbc, GoalsApi goals, VisionImages images) {
        this.jdbc = jdbc;
        this.goals = goals;
        this.images = images;
    }

    record Tile(long id, int year, Long goalId, String title, String affirmation, String imageIdea, String image,
            String color, String size, int position) {
    }

    record Board(int year, String theme, List<Tile> tiles) {
    }

    record TileInput(Long goalId, String title, String affirmation, String imageIdea, String color, String size) {
    }

    private static final RowMapper<Tile> TILE = (rs, i) -> new Tile(rs.getLong("id"), rs.getInt("year"),
            nullableLong(rs, "goal_id"), rs.getString("title"), rs.getString("affirmation"),
            rs.getString("image_idea"), rs.getString("image_file"), rs.getString("color"), rs.getString("size"),
            rs.getInt("position"));

    @Transactional(readOnly = true)
    Board board(int year) {
        checkYear(year);
        List<String> theme = jdbc.queryForList("select theme from vision_board where year = ?", String.class, year);
        return new Board(year, theme.isEmpty() ? null : theme.get(0),
                jdbc.query("select * from vision_tile where year = ? order by position, id", TILE, year));
    }

    Board setTheme(int year, String theme) {
        checkYear(year);
        String t = clean(theme, 160);
        jdbc.update("insert into vision_board (year, theme) values (?, ?) on conflict (year) do update set theme = excluded.theme",
                year, t);
        return board(year);
    }

    Tile create(int year, TileInput in) {
        checkYear(year);
        Clean c = validate(year, in);
        Integer last = jdbc.queryForObject("select max(position) from vision_tile where year = ?", Integer.class, year);
        jdbc.update("""
                insert into vision_tile (year, goal_id, title, affirmation, image_idea, color, size, position)
                values (?, ?, ?, ?, ?, ?, ?, ?)""",
                year, c.goalId, c.title, c.affirmation, c.imageIdea, c.color, c.size, last == null ? 0 : last + 1);
        Long id = jdbc.queryForObject("select last_insert_rowid()", Long.class);
        return tile(id);
    }

    Tile update(long id, TileInput in) {
        Tile old = tile(id);
        Clean c = validate(old.year(), in);
        jdbc.update("""
                update vision_tile set goal_id = ?, title = ?, affirmation = ?, image_idea = ?, color = ?, size = ?
                where id = ?""", c.goalId, c.title, c.affirmation, c.imageIdea, c.color, c.size, id);
        return tile(id);
    }

    void delete(long id) {
        Tile old = tile(id);
        jdbc.update("delete from vision_tile where id = ?", id);
        images.delete(old.image());
    }

    Board reorder(int year, List<Long> ids) {
        checkYear(year);
        List<Long> unique = new ArrayList<>(new LinkedHashSet<>(ids == null ? List.of() : ids));
        Set<Long> onBoard = new HashSet<>(jdbc.queryForList("select id from vision_tile where year = ?", Long.class, year));
        int i = 0;
        for (Long id : unique) {
            if (!onBoard.contains(id)) throw new IllegalArgumentException("Tile " + id + " isn't on the " + year + " board");
            jdbc.update("update vision_tile set position = ? where id = ?", i++, id);
        }
        return board(year);
    }

    /** Adds a tile for each of the year's goals that has none yet (abandoned goals are left out). */
    Board addGoalTiles(int year) {
        checkYear(year);
        Set<Long> have = new HashSet<>(jdbc.queryForList(
                "select goal_id from vision_tile where year = ? and goal_id is not null", Long.class, year));
        for (GoalsApi.GoalRef g : goals.goals(year)) {
            if (have.contains(g.id()) || g.status().equals("ABANDONED")) continue;
            create(year, new TileInput(g.id(), g.title(), null, null, null, "M"));
        }
        return board(year);
    }

    Tile setImage(long id, byte[] bytes) {
        Tile old = tile(id);
        String name = images.save(bytes);
        jdbc.update("update vision_tile set image_file = ? where id = ?", name, id);
        images.delete(old.image());
        return tile(id);
    }

    Tile removeImage(long id) {
        Tile old = tile(id);
        jdbc.update("update vision_tile set image_file = null where id = ?", id);
        images.delete(old.image());
        return tile(id);
    }

    // --- helpers ---

    private static Long nullableLong(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        long v = rs.getLong(column);
        return rs.wasNull() ? null : v;
    }

    private Tile tile(long id) {
        List<Tile> found = jdbc.query("select * from vision_tile where id = ?", TILE, id);
        if (found.isEmpty()) throw new NotFoundException("Vision tile", id);
        return found.get(0);
    }

    private record Clean(Long goalId, String title, String affirmation, String imageIdea, String color, String size) {
    }

    private Clean validate(int year, TileInput in) {
        if (in == null) throw new IllegalArgumentException("Tile details are missing");
        String title = clean(in.title(), 120);
        Long goalId = in.goalId();
        if (goalId != null) {
            Map<Long, GoalsApi.GoalRef> byId = goals.goals(year).stream()
                    .collect(Collectors.toMap(GoalsApi.GoalRef::id, Function.identity()));
            GoalsApi.GoalRef g = byId.get(goalId);
            if (g == null) throw new IllegalArgumentException("That goal isn't one of your " + year + " goals");
            if (title == null) title = g.title();
        }
        if (title == null) throw new IllegalArgumentException("Give the tile a title");
        String color = clean(in.color(), 7);
        if (color != null && !color.matches("#[0-9a-fA-F]{6}")) throw new IllegalArgumentException("Colour must look like #a1b2c3");
        String size = in.size() == null ? "M" : in.size().trim().toUpperCase();
        if (!SIZES.contains(size)) throw new IllegalArgumentException("Size must be S, M, L or T");
        return new Clean(goalId, title, clean(in.affirmation(), 300), clean(in.imageIdea(), 300), color, size);
    }

    private static String clean(String s, int max) {
        if (s == null || s.isBlank()) return null;
        String t = s.strip();
        if (t.length() > max) throw new IllegalArgumentException("Please keep it under " + max + " characters");
        return t;
    }

    private static void checkYear(int year) {
        if (year < 2000 || year > 2100) throw new IllegalArgumentException("Pick a year between 2000 and 2100");
    }
}
