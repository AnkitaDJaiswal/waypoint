-- Phase 1: goals, milestones, goal progress, and step tasks.
-- Dates are stored as ISO text (YYYY-MM-DD) so a day never shifts with time zones.

CREATE TABLE goal (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    life_area_id   INTEGER NOT NULL REFERENCES life_area (id),
    year           INTEGER NOT NULL,
    title          TEXT    NOT NULL,
    description    TEXT,
    metric_unit    TEXT,
    start_value    REAL    NOT NULL DEFAULT 0,
    target_value   REAL,
    deadline       TEXT,
    status         TEXT    NOT NULL DEFAULT 'ACTIVE',
    status_date    TEXT,
    abandon_reason TEXT,
    sort_order     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX goal_year ON goal (year);

CREATE TABLE milestone (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id     INTEGER NOT NULL REFERENCES goal (id) ON DELETE CASCADE,
    title       TEXT    NOT NULL,
    target_date TEXT,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    done        INTEGER NOT NULL DEFAULT 0,
    done_date   TEXT
);
CREATE INDEX milestone_goal ON milestone (goal_id);

-- Each row is one logged measurement. ADD adds to the running total; SET replaces it.
-- Rows are never overwritten, so trend charts can be built from this history.
CREATE TABLE goal_progress_entry (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id    INTEGER NOT NULL REFERENCES goal (id) ON DELETE CASCADE,
    entry_date TEXT    NOT NULL,
    kind       TEXT    NOT NULL,
    amount     REAL    NOT NULL,
    note       TEXT
);
CREATE INDEX progress_goal ON goal_progress_entry (goal_id, entry_date);

-- Tasks belong to the planning module. A task may hang under a milestone (goal work)
-- or stand alone (life admin). milestone_id is a plain reference, not a foreign key,
-- so the two modules stay independent.
CREATE TABLE task (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    title         TEXT    NOT NULL,
    notes         TEXT,
    status        TEXT    NOT NULL DEFAULT 'OPEN',
    milestone_id  INTEGER,
    life_area_id  INTEGER,
    backlog_month TEXT,
    planned_date  TEXT,
    done_date     TEXT,
    sort_order    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX task_milestone ON task (milestone_id);
CREATE INDEX task_backlog ON task (backlog_month);
