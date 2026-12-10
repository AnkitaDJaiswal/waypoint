# 0007. Undo and redo for every change, recorded by SQLite triggers

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

People expect Undo and Redo on every page: a ticked routine, a dragged task, a deleted goal. Writing "undo" code by hand for every feature (the Command pattern per action) would touch every module and is easy to get wrong, especially for cascading deletes.

## Decision

Make undo a cross-cutting concern in its own `history` module:

- At startup, `UndoHistory` installs three triggers per data table (insert, update, delete). Each trigger writes the SQL that **reverses** that row change into `undo_log`.
- `UndoRecordingFilter`, a servlet filter, wraps every changing API request (`POST`, `PUT`, `PATCH`, `DELETE`) so all row changes from one request form **one undo step** with a readable label such as "Delete task".
- Undo runs a step's reversing SQL newest first. While it runs, the same triggers record the opposite SQL as a redo step. A new change clears the redo stack. The last 100 steps are kept.
- Reads, backups, AI calls and undo itself are not recorded. Triggers are dropped on shutdown and re-created after migrations, so they always match the current columns.

## Alternatives considered

- **Command pattern per feature:** explicit and portable, but every module would need undo logic, and new features could forget it.
- **Event sourcing:** a full history by design, but a large shift in how every module stores data.
- **Database snapshots:** simple, but heavy for every click.

## Consequences

- New features get undo for free, with no extra code in their module.
- It depends on SQLite triggers, so a move to another database would need this module rewritten (it is isolated in one place).
- Files on disk (vision board pictures) are outside the database and are not undone.
