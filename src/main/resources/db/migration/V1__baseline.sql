-- Waypoint baseline schema.
-- Life areas are created here so a fresh install starts with the default areas.

CREATE TABLE life_area (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL UNIQUE,
    color       TEXT    NOT NULL,
    sort_order  INTEGER NOT NULL,
    archived    INTEGER NOT NULL DEFAULT 0
);

INSERT INTO life_area (name, color, sort_order) VALUES
    ('Health',        '#2E9E6B', 1),
    ('Career',        '#3B6FD8', 2),
    ('Money',         '#C88A12', 3),
    ('Relationships', '#D2557A', 4);
