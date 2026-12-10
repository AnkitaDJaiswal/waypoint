# 0003. Modules talk through small public APIs and events

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Modules have to cooperate. A few examples:

- The dashboard (Insights) needs goal progress from Goals and task counts from Planning.
- Brain dump turns a note into a task, which belongs to Planning.
- When a milestone is deleted in Goals, the tasks under it in Planning must go too.

If modules call each other's internal services freely, they become tightly coupled, and cycles appear (Goals needs Planning, Planning needs Goals).

## Decision

Use two styles, chosen by the direction of the need:

1. **Query or command through a small public API class** when a module needs something *now* from another module. Examples: `GoalsApi` (read-only goal trends, life areas) and `PlanningApi` (create a task). These classes return simple records, never entities, so the caller can't change another module's data behind its back.
2. **Publish an event** when a module has *done something* that others may react to, and it should not know who they are. Example: Goals publishes `MilestonesRemoved`; Planning listens and deletes the matching tasks. Goals never imports anything from Planning, so there is no cycle.

Events are published with Spring's `ApplicationEventPublisher` and handled synchronously, inside the same transaction, so the delete and its clean-up succeed or fail together.

## Alternatives considered

- **Direct calls everywhere:** simplest to write, but creates cycles and couples modules to each other's internals.
- **Foreign keys with `ON DELETE CASCADE` across modules:** would do the clean-up in the database, but ties one module's tables to another's and hides a business rule in the schema.
- **Asynchronous events with a transactional outbox** (Spring Modulith's event publication registry): more resilient for slow or remote listeners, but unnecessary while all listeners are fast and local. It is the natural next step if a listener ever becomes slow or a module moves out of process.

## Consequences

- The dependency graph has no cycles, and `ModularityTests` keeps it that way.
- A new module can react to existing events without changing the publisher (open for extension, closed for modification).
- Event flows are less obvious than direct calls, so each event record documents who publishes it and why.
