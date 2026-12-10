-- The order of tasks within a day, set by dragging them on the Today page.
ALTER TABLE task ADD COLUMN day_order INTEGER NOT NULL DEFAULT 1000000;
