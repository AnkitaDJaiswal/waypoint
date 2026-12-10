-- Phase 2: weekly and daily planning, and the brain dump inbox.

-- The ISO week a task is planned into, such as 2027-W03 (weeks start on Monday).
ALTER TABLE task ADD COLUMN planned_week TEXT;
CREATE INDEX task_week ON task (planned_week);
CREATE INDEX task_day ON task (planned_date);

-- Top 5 priorities for a week, in order.
CREATE TABLE week_priority (
    week     TEXT    NOT NULL,
    task_id  INTEGER NOT NULL REFERENCES task (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (week, task_id)
);

-- Top 3 priorities for a day, in order.
CREATE TABLE day_priority (
    day      TEXT    NOT NULL,
    task_id  INTEGER NOT NULL REFERENCES task (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (day, task_id)
);

-- Free-form thoughts. NEW entries wait in the inbox until turned into a task or goal,
-- kept as a note, or dismissed. Nothing is deleted when processed.
CREATE TABLE brain_dump_entry (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    text        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL,
    status      TEXT    NOT NULL DEFAULT 'NEW',
    task_id     INTEGER,
    goal_id     INTEGER,
    resolved_on TEXT
);
CREATE INDEX brain_dump_status ON brain_dump_entry (status, created_at);
