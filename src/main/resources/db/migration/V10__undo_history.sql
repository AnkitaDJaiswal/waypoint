-- Undo / redo. Triggers (created at startup for every data table) write the SQL that reverses each change
-- into undo_log, grouped into steps: one step per change you make in the app.
CREATE TABLE undo_step (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    stack TEXT    NOT NULL,             -- 'undo' or 'redo'
    label TEXT    NOT NULL,
    at    TEXT    NOT NULL
);
CREATE TABLE undo_log (
    seq  INTEGER PRIMARY KEY AUTOINCREMENT,
    step INTEGER NOT NULL,
    sql  TEXT    NOT NULL
);
CREATE INDEX undo_log_step ON undo_log (step, seq);
-- mode: 'off' (nothing recorded) or 'on'; step: the step being recorded.
CREATE TABLE undo_state (
    k TEXT NOT NULL PRIMARY KEY,
    v TEXT
);
INSERT INTO undo_state (k, v) VALUES ('mode', 'off'), ('step', NULL);
