-- In plain words: the month page is now the "Month Planner", so a task's month column is renamed from
-- backlog_month to plan_month. No data changes: every task keeps its month.
ALTER TABLE task RENAME COLUMN backlog_month TO plan_month;

DROP INDEX IF EXISTS task_backlog;
CREATE INDEX task_plan_month ON task (plan_month);

-- Saved undo/redo steps are SQL text that names the old column; point them at the new one so Undo
-- still works for changes made before this upgrade.
UPDATE undo_log SET sql = replace(sql, 'backlog_month', 'plan_month') WHERE sql LIKE '%backlog_month%';
