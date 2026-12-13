-- In plain words: a task can now be one of two kinds.
--   TASK     = a real piece of planned work (the default, and what every existing row stays).
--   ACTIVITY = a small day-to-day activity (laundry, call the bank). It lives only on its day, on the Today
--              page's "Day-to-Day Activities" card, and never shows on the Month Planner.
ALTER TABLE task ADD COLUMN kind TEXT NOT NULL DEFAULT 'TASK';
