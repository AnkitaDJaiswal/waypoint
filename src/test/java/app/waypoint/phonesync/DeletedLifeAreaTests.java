package app.waypoint.phonesync;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * In plain words: a life area deleted before syncing knew about life areas is written down as deleted by V21, so the
 * iPhone's untouched copy can't bring it back.
 */
class DeletedLifeAreaTests {

    @TempDir
    Path dir;

    @Test
    void onlyTheDeletedOneIsWrittenDown() {
        var source = new DriverManagerDataSource("jdbc:sqlite:" + dir.resolve("waypoint.db"));
        Flyway.configure().dataSource(source).target("20").load().migrate();
        var jdbc = new JdbcTemplate(source);
        jdbc.update("delete from life_area where id = 3");
        Flyway.configure().dataSource(source).load().migrate();
        assertThat(jdbc.queryForList("select tbl || key from sync_stamp", String.class)).containsExactly("life_area[3]");
    }
}
