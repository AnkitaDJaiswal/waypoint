# 0004. SQLite with Flyway migrations, data kept outside the code

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

All data belongs to one person on one laptop. The app should start with no setup, back up as a single file, and never put personal data into the public repository. The schema will change with every phase, and existing data must upgrade safely.

## Decision

- Use **SQLite**: one file, `waypoint.db`, in a data folder **outside the code folder** (`~/Waypoint/data` by default, `WAYPOINT_DATA_DIR` to change it). The first start creates an empty database with four default life areas.
- Access it through **Spring Data JPA** (Hibernate's community SQLite dialect) for entities, and plain `JdbcTemplate` where SQL is clearer (vision board, routines grid, undo history).
- Own the schema with **Flyway**: numbered migrations `V1__...sql` to `V10__...sql` in `src/main/resources/db/migration`. A released migration is never edited; every change is a new migration. Hibernate never creates or alters tables (`ddl-auto=none`).
- Turn on `PRAGMA foreign_keys` and use a connection pool of **one**, because SQLite allows one writer at a time and a single user never needs more.

## Alternatives considered

- **PostgreSQL or MySQL:** excellent databases, but they need a server installed and running. That is a poor fit for an app that should start with one command on a laptop.
- **H2 file database:** also embedded, but SQLite files are a widely readable, stable format with tools everywhere, which matters for long-lived personal data.
- **Hibernate `ddl-auto=update`:** convenient, but it can't rename or move data safely and leaves no history of schema changes.

## Consequences

- Zero setup, and a backup is just a copy of one file plus the pictures folder.
- Schema history is reviewable in pull requests, and every install upgrades the same way.
- SQLite types are loose (an `INTEGER` id maps to a Java `Long`), so Hibernate's schema validation is switched off; the tests that start the app against a fresh database cover that instead.
- Concurrency is limited to one writer. That is fine for one user, and would be the first thing to revisit for a multi-user version.
