-- "My Streaks": the routines the owner chose to show in the streaks card (up to 3).
-- 0 = not chosen. Kept on the routine itself, so a choice stays from month to month until changed.
-- When none is chosen, the card shows the 3 longest streaks by itself.
ALTER TABLE routine ADD COLUMN streak_pick INTEGER NOT NULL DEFAULT 0;
