package app.waypoint;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * In plain words: checks that an existing database (one made before the Month Planner rename) upgrades
 * safely: every task keeps its month, and saved Undo steps point at the renamed column.
 */
class PlanMonthMigrationTests {

    @TempDir
    Path folder;

    @Test
    void anOldDatabaseKeepsEveryTaskInItsMonth() {
        DriverManagerDataSource db = new DriverManagerDataSource("jdbc:sqlite:" + folder.resolve("old.db"));
        JdbcTemplate jdbc = new JdbcTemplate(db);

        // A database as it was before V12
        Flyway.configure().dataSource(db).target("11").load().migrate();
        jdbc.update("insert into task (title, backlog_month) values ('Book dentist', '2026-12')");
        jdbc.update("insert into undo_step (stack, label, at) values ('undo', 'test', '2026-12-12')");
        jdbc.update("insert into undo_log (step, sql) values (1, 'update task set backlog_month = null where id = 1')");

        // Upgrade to the latest version
        Flyway.configure().dataSource(db).load().migrate();

        assertThat(jdbc.queryForObject("select plan_month from task where title = 'Book dentist'", String.class))
                .isEqualTo("2026-12");
        assertThat(jdbc.queryForObject("select sql from undo_log where step = 1", String.class))
                .isEqualTo("update task set plan_month = null where id = 1");
    }
}
