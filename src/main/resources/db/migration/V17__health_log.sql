-- Today's Health: a few numbers logged once a day on the Today page.
-- One row per day. Every value may be empty (null) until the owner types it; water starts at 0 glasses.
-- Times are "HH:mm" text. sleep_time is when she went to bed the night before this day.
CREATE TABLE health_day (
    day           TEXT    NOT NULL PRIMARY KEY,
    water_glasses INTEGER NOT NULL DEFAULT 0 CHECK (water_glasses BETWEEN 0 AND 30),
    wake_time     TEXT,
    sleep_time    TEXT,
    calories      INTEGER CHECK (calories BETWEEN 0 AND 20000),
    protein_g     INTEGER CHECK (protein_g BETWEEN 0 AND 1000),
    steps         INTEGER CHECK (steps BETWEEN 0 AND 200000),
    weight_kg     REAL    CHECK (weight_kg BETWEEN 20 AND 400)
);

-- The owner's own targets. A new row starts on the day it was saved (from_day), so past days keep
-- the targets they had: a day uses the newest row whose from_day is on or before it.
-- With no row yet, the app uses its defaults (see HealthTargets.DEFAULTS).
CREATE TABLE health_targets (
    from_day       TEXT    NOT NULL PRIMARY KEY,
    water_glasses  INTEGER NOT NULL CHECK (water_glasses BETWEEN 1 AND 20),
    glass_ml       INTEGER NOT NULL CHECK (glass_ml BETWEEN 50 AND 1000),
    wake_by        TEXT    NOT NULL,
    sleep_by       TEXT    NOT NULL,
    calories_max   INTEGER NOT NULL CHECK (calories_max BETWEEN 500 AND 10000),
    protein_min_g  INTEGER NOT NULL CHECK (protein_min_g BETWEEN 0 AND 500),
    steps_min      INTEGER NOT NULL CHECK (steps_min BETWEEN 0 AND 100000),
    weigh_in_day   INTEGER NOT NULL CHECK (weigh_in_day BETWEEN 1 AND 7),
    goal_weight_kg REAL,
    hidden         TEXT    NOT NULL DEFAULT ''
);
