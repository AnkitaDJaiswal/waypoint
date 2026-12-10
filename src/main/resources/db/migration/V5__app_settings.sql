-- Small app-wide settings, such as whether local AI is on and which model it uses.
CREATE TABLE app_setting (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
