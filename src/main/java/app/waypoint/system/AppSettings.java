package app.waypoint.system;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Simple key/value settings stored in the local database. */
@Component
public class AppSettings {

    private final JdbcTemplate jdbc;

    AppSettings(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<String> get(String key) {
        List<String> values = jdbc.queryForList("select value from app_setting where key = ?", String.class, key);
        return values.stream().findFirst();
    }

    public void put(String key, String value) {
        jdbc.update("insert into app_setting(key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
                key, value);
    }
}
