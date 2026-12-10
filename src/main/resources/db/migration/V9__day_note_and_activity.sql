-- "One line about today": an optional short note per day, written in the evening.
CREATE TABLE day_note (
    day        TEXT NOT NULL PRIMARY KEY,
    text       TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Days on which anything was added or changed in the app, for the "days in a row" streak.
CREATE TABLE activity_day (
    day TEXT NOT NULL PRIMARY KEY
);
