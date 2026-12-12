# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Waypoint is built phase by phase. Months from now it will be hard to remember why the code looks the way it does, for example why there is no separate database server, or why one module sends an event instead of calling another. Code shows *what* was built; it rarely shows *why*, or what else was considered.

## Decision

Keep short architecture decision records (ADRs) in `docs/adr`, one Markdown file per decision, numbered in order. Each has a status, the context, the decision, the alternatives and the consequences. Accepted records are not rewritten; a new record supersedes an old one.

## Alternatives considered

- **Comments in the code only:** good for local detail, but a decision like "one process" has no single file to live in.
- **A wiki:** drifts away from the code and is not reviewed in pull requests.

## Consequences

- Every significant change of direction comes with a small ADR in the same pull request.
- New readers (or an interviewer) can understand the trade-offs in a few minutes.
