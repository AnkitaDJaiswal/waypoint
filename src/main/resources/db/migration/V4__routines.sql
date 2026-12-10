-- Phase 3: routines chosen per month, ticked per day.

CREATE TABLE routine (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT    NOT NULL,
    life_area_id INTEGER
);

-- Which routines are on the list for a month, in what order, and from which day.
-- A routine added mid-month only counts from added_on.
CREATE TABLE routine_month (
    routine_id INTEGER NOT NULL REFERENCES routine (id) ON DELETE CASCADE,
    month      TEXT    NOT NULL,
    position   INTEGER NOT NULL,
    added_on   TEXT    NOT NULL,
    PRIMARY KEY (routine_id, month)
);
CREATE INDEX routine_month_month ON routine_month (month);

-- One row per routine per day it was done. Kept even if the routine leaves later months.
CREATE TABLE routine_check (
    routine_id INTEGER NOT NULL REFERENCES routine (id) ON DELETE CASCADE,
    day        TEXT    NOT NULL,
    PRIMARY KEY (routine_id, day)
);
CREATE INDEX routine_check_day ON routine_check (day);

-- Months whose routine list has been set up (carried over or edited), so an emptied list stays empty.
CREATE TABLE routine_month_plan (
    month       TEXT PRIMARY KEY,
    carried_from TEXT
);
