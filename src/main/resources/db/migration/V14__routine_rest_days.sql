-- Rest days: days a routine does not apply (for example a work routine at the weekend).
-- A rest day can't be ticked and is left out of every count, streak and chart.

-- Weekly rest days for a routine in one month, as weekday names: 'SATURDAY,SUNDAY'.
-- Empty means none. Copied to the next month together with the list.
ALTER TABLE routine_month ADD COLUMN rest_weekdays TEXT NOT NULL DEFAULT '';

-- Single rest days, such as a holiday. One row per routine per day.
CREATE TABLE routine_rest_day (
    routine_id INTEGER NOT NULL REFERENCES routine (id) ON DELETE CASCADE,
    day        TEXT    NOT NULL,
    PRIMARY KEY (routine_id, day)
);
CREATE INDEX routine_rest_day_day ON routine_rest_day (day);
