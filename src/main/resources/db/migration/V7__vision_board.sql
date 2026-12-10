-- Phase 5: one vision board per year, made of tiles. A tile usually stands for one goal.
-- goal_id is a plain reference (not a foreign key), so the vision and goals modules stay independent.
-- image_file is a file name inside the data folder's vision/ folder, never a path.

CREATE TABLE vision_board (
    year  INTEGER PRIMARY KEY,
    theme TEXT
);

CREATE TABLE vision_tile (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    year        INTEGER NOT NULL,
    goal_id     INTEGER,
    title       TEXT    NOT NULL,
    affirmation TEXT,
    image_idea  TEXT,
    image_file  TEXT,
    color       TEXT,
    size        TEXT    NOT NULL DEFAULT 'M',
    position    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX vision_tile_year ON vision_tile (year, position);
