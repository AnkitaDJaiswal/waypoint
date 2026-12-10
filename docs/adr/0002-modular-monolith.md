# 0002. One modular monolith, with boundaries checked by Spring Modulith

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Waypoint is a personal planner that runs on one laptop for one person. It still has many distinct areas: goals, planning, routines, brain dump, insights, a vision board, backups, AI helpers and undo history. Each will keep growing (a Finance module is planned).

Two forces pull against each other:

- **Simple to run:** someone who clones the repository should start it with one command. No containers, no message broker, no service discovery.
- **Easy to change:** a change in one area should not ripple through the others, and the code should not turn into one big ball of classes that all know each other.

## Decision

Build **one Spring Boot application** split into **modules**, one Java package per business area under `app.waypoint` (`goals`, `planning`, `routines`, `braindump`, `insights`, `vision`, `backup`, `ai`, `history`, `system`).

- Each module keeps its entities, repositories and services **package-private**. Only a few deliberately public types (for example `GoalsApi`, `PlanningApi` and the `MilestonesRemoved` event) can be used by other modules.
- [Spring Modulith](https://spring.io/projects/spring-modulith) verifies these rules in `ModularityTests`. If a module reaches into another module's internal classes, or two modules depend on each other in a cycle, **the build fails**.
- Each module owns its own tables. Tables in different modules refer to each other by stored id, not by foreign key (see [0004](0004-sqlite-and-flyway.md)).

## Alternatives considered

- **Microservices:** clean separation, but it would need several processes, network calls, distributed transactions and deployment tooling, all for a single user on a laptop. The cost has no matching benefit here.
- **Classic layered monolith** (`controllers/`, `services/`, `repositories/` packages across the whole app): simple at first, but every feature is spread over every layer, and nothing stops any class from using any other.

## Consequences

- One process, one database file, one command to run. Calls between modules are plain method calls inside one transaction.
- Boundaries are enforced by a test, not by good intentions, so they stay intact as the app grows.
- If a module ever had to become its own service, its public API and events are already the seam to cut along.
- Discipline is needed: adding something to a module's public API is a design decision, not a shortcut.
