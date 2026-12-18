-- My Health page (docs/specs/2026-12-my-health-page.md).

-- In plain words: which routines are health habits, and how often each one should be done.
-- on_health = 1 shows the routine in My Health's Habits card. per_period + times say "daily" (DAY, 1),
-- "3 times a week" (WEEK, 3) or "twice a month" (MONTH, 2). Ticks still come from Today and Daily Routines.
ALTER TABLE routine ADD COLUMN on_health INTEGER NOT NULL DEFAULT 0;
ALTER TABLE routine ADD COLUMN per_period TEXT NOT NULL DEFAULT 'DAY' CHECK (per_period IN ('DAY', 'WEEK', 'MONTH'));
ALTER TABLE routine ADD COLUMN times INTEGER NOT NULL DEFAULT 1 CHECK (times BETWEEN 1 AND 31);

-- In plain words: how a goal counts its progress, and where its number comes from.
-- progress_by: VALUE = from start to target (as before); MILESTONES = each milestone is an equal share,
-- with part credit for a milestone not fully met.
-- source: ENTRIES = numbers typed on the goal (as before); ROUTINE = count of a routine's ticks this year;
-- WEIGHT / WAIST = the monthly body check-in; REVIEWS = one per saved monthly health review.
ALTER TABLE goal ADD COLUMN progress_by TEXT NOT NULL DEFAULT 'VALUE' CHECK (progress_by IN ('VALUE', 'MILESTONES'));
ALTER TABLE goal ADD COLUMN source TEXT NOT NULL DEFAULT 'ENTRIES'
    CHECK (source IN ('ENTRIES', 'ROUTINE', 'WEIGHT', 'WAIST', 'REVIEWS'));
ALTER TABLE goal ADD COLUMN source_routine_id INTEGER REFERENCES routine (id) ON DELETE SET NULL;

-- In plain words: the number a milestone must reach by its date, counted from the start of the year
-- (e.g. 39 workouts by 31 March, 78 by 30 June). Empty: the milestone is simply ticked done or not.
ALTER TABLE milestone ADD COLUMN target_value REAL;

-- In plain words: the monthly body check-in, usually on the 1st. One row per day; every measure is optional.
CREATE TABLE body_checkin (
    day       TEXT NOT NULL PRIMARY KEY,
    weight_kg REAL CHECK (weight_kg BETWEEN 20 AND 400),
    waist_cm  REAL CHECK (waist_cm BETWEEN 20 AND 300),
    hips_cm   REAL CHECK (hips_cm BETWEEN 20 AND 300),
    arms_cm   REAL CHECK (arms_cm BETWEEN 5 AND 100),
    thighs_cm REAL CHECK (thighs_cm BETWEEN 10 AND 150),
    note      TEXT
);

-- In plain words: a test result from a lab or a check-up, such as "Vitamin D 32 ng/mL" on a day.
CREATE TABLE test_result (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    day   TEXT NOT NULL,
    name  TEXT NOT NULL,
    value REAL NOT NULL,
    unit  TEXT,
    note  TEXT
);
CREATE INDEX test_result_day ON test_result (day);

-- In plain words: the "Coming Up" list. Each item has its next date. Pressing Done writes last_done and moves
-- due_day to the next date by its repeat rule: NONE (once), DAYS (every repeat_n days), MONTH_DAY (that day of
-- every month), MONTH_END (last day of every month), YEARS (every repeat_n years).
-- kind tells the screen which window Done opens: CHECKIN, REVIEW, TEST or OTHER.
CREATE TABLE coming_up (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    due_day     TEXT    NOT NULL,
    repeat_kind TEXT    NOT NULL DEFAULT 'NONE'
        CHECK (repeat_kind IN ('NONE', 'DAYS', 'MONTH_DAY', 'MONTH_END', 'YEARS')),
    repeat_n    INTEGER NOT NULL DEFAULT 1 CHECK (repeat_n BETWEEN 1 AND 366),
    kind        TEXT    NOT NULL DEFAULT 'OTHER' CHECK (kind IN ('CHECKIN', 'REVIEW', 'TEST', 'OTHER')),
    last_done   TEXT,
    finished    INTEGER NOT NULL DEFAULT 0
);

-- Two items every owner gets: the monthly check-in on the 1st and the review on the last day of the month.
INSERT INTO coming_up (title, due_day, repeat_kind, repeat_n, kind)
VALUES ('Monthly Check-In', date('now', 'start of month', '+1 month'), 'MONTH_DAY', 1, 'CHECKIN'),
       ('Monthly Health Review', date('now', 'start of month', '+1 month', '-1 day'), 'MONTH_END', 1, 'REVIEW');

-- In plain words: the monthly health review. One row per month once it is saved: a few notes and the targets
-- set for next month (free text, e.g. "Walk 2,500 steps a day").
CREATE TABLE health_review (
    month        TEXT NOT NULL PRIMARY KEY,
    saved_on     TEXT NOT NULL,
    notes        TEXT,
    next_targets TEXT
);
