-- Backlog Planning, notebook style (docs/specs/2026-12-backlog-planning-notebook.md).

-- In plain words: a task's place on its month's Backlog Tasks List, like a line number in a notebook.
-- Existing tasks keep the order they had (by id). A new task, or one brought in from an earlier month,
-- gets the next number, so it joins the end of the list.
ALTER TABLE task ADD COLUMN list_order INTEGER NOT NULL DEFAULT 0;
UPDATE task SET list_order = id;

-- In plain words: what the owner decided about a week's unfinished tasks. "Carry to This Week" writes one row
-- per task with to_week set; "Leave in Backlog" writes to_week as empty (null). A past week reads these rows to
-- say "Carried to Week 3". Nothing is ever written by itself, only when she presses one of the two buttons.
CREATE TABLE week_carry (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL REFERENCES task (id) ON DELETE CASCADE,
    from_week  TEXT    NOT NULL,
    to_week    TEXT,
    carried_on TEXT    NOT NULL
);
CREATE INDEX week_carry_from ON week_carry (from_week);
