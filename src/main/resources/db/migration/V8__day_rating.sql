-- "How was your day?": one rating per day, 1 (rough day) to 5 (great, productive day).
-- Kept per day so the dashboard can show trends later.
CREATE TABLE day_rating (
    day        TEXT    NOT NULL PRIMARY KEY,
    stars      INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    rated_at   TEXT    NOT NULL
);
