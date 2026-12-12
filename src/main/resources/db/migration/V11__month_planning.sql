-- Month Backlog redesign (docs/specs/2026-12-month-backlog-polish.md).

-- "How was your month?": one rating per month, 1 (rough month) to 5 (great month). Month looks like 2026-12.
CREATE TABLE month_rating (
    month    TEXT    NOT NULL PRIMARY KEY,
    stars    INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    rated_at TEXT    NOT NULL
);

-- "One line about this month": an optional short note per month.
CREATE TABLE month_note (
    month      TEXT NOT NULL PRIMARY KEY,
    text       TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Top 3 Goals This Month. A goal is either written by the user (title set, milestone_id empty)
-- or linked to a milestone of an annual goal (milestone_id set; its steps are the milestone's tasks).
CREATE TABLE month_goal (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    month        TEXT    NOT NULL,
    title        TEXT,
    milestone_id INTEGER,
    position     INTEGER NOT NULL
);
CREATE INDEX month_goal_month ON month_goal (month, position);

-- The user's own monthly goal a task is a step of (empty for ordinary tasks and for milestone tasks).
ALTER TABLE task ADD COLUMN month_goal_id INTEGER;
