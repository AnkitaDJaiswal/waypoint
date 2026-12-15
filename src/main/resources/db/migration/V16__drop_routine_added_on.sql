-- Every routine now counts from the 1st of its month (decided 15 Dec 2026), so the day a routine
-- was added to a month's list is no longer used anywhere. Remove the column.
--
-- SQLite won't drop a column that a trigger mentions. The undo triggers are normally removed on a clean
-- shutdown, but after a crash they may still be here, so remove this table's ones first. UndoHistory
-- recreates them (matching the new columns) as soon as the app has started.
DROP TRIGGER IF EXISTS undo_trg_routine_month_i;
DROP TRIGGER IF EXISTS undo_trg_routine_month_u;
DROP TRIGGER IF EXISTS undo_trg_routine_month_d;
ALTER TABLE routine_month DROP COLUMN added_on;
