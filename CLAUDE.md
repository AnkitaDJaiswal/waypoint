<!--
  What is this file?
  CLAUDE.md is a note for Claude (the AI helper). Claude reads it at the start of every
  session in this repo, like a new team member reading the team wiki on day one.
  It holds the rules we agreed once, so we don't have to repeat them in every chat.
  Keep it short: only rules that matter on most tasks. Details live in the linked docs.
-->

# Waypoint: notes for Claude

Waypoint is a private, local-only life planner: yearly goals, a Month Planner, a Week Planner,
a Today page, routines, a dashboard and a vision board. It is the owner's daily app **and** an
interview portfolio project, so code must be clean, well commented and easy to explain.

## Commands

| What | Command |
| --- | --- |
| Backend tests (fast, what CI runs) | `./mvnw -B -Dskip.frontend=true test` |
| One test class | `./mvnw -B -Dskip.frontend=true test -Dtest=PlanningApiTests` |
| Everything (React build + tests + jar) | `./mvnw -B verify` |
| Run the app | `./mvnw spring-boot:run`, then open http://localhost:8765 |
| Live-reload screens | `cd frontend && npm install && npm run dev` (port 5173) |
| iPhone app: tests / build / live reload | `cd frontend && npm test` / `npm run build:phone` / `npm run dev:phone` |
| Type-check screens | `cd frontend && npx tsc -b` |

Run the backend tests before every commit. `ModularityTests` fails if a module reaches into another.

## How the code is organised

- **Modular monolith.** One Spring Boot app, twelve modules under `src/main/java/app/waypoint/`
  (goals, planning, routines, braindump, health, insights, vision, ai, backup, history, phonesync, system).
- Modules talk only through a small public API (e.g. `PlanningApi`, `GoalsApi`) or events.
  Everything else in a module stays package-private. See `docs/adr/0003-*.md`.
- Inside a module: **Controller** (HTTP in/out) → **Service** (rules) → **Repository** (database).
  Controllers hold no business rules.
- Use Java **records** for request and response shapes (DTOs).
- Screens: React + TypeScript in `frontend/src/pages/<area>/`. All server calls go through `frontend/src/api.ts`.

## Rules that must not be broken

1. **Flyway owns the database.** Any schema change is a new file `V<next>__what.sql` in
   `src/main/resources/db/migration/`. Never edit an old migration.
2. **Local-first privacy.** Nothing leaves the computer: no cloud calls, no telemetry, no accounts.
   One exception the owner chose: iPhone Sync (off by default) puts a file in her own iCloud Drive (`docs/adr/0010-*.md`).
   AI only through the local Ollama model, and AI only *suggests*; the user accepts.
3. **Never commit personal data** (`*.db`, `data/`, `.env`).
4. **Tasks never move by themselves.** Unfinished tasks stay where they are until the user moves them.
5. **Every change can be undone.** `UndoHistory` adds undo triggers to every table by itself. A new
   table that is *not* user data (a log, a cache) must be added to its `SKIP` list. See `docs/adr/0007-*.md`.

6. **Rules the iPhone uses live twice** (routines, tasks, the day, health, brain dump). The iPhone can't run Java, so `frontend/src/phone/engine/` holds TypeScript twins. Change both,
   then refill and re-run the shared cases in `shared-tests/` (`docs/iphone-app.md` says how).

## Code style

- Every class starts with a short **"In plain words:"** comment saying what it does, as if to a
  non-programmer. Example: `/** In plain words: the waiter. Takes the order from the screen and passes it to the kitchen. */`
- Small classes with one job (SOLID). Clear names over clever code.
- New behaviour comes with a test. API tests live in `src/test/java/app/waypoint/`.
- A big design choice gets a new ADR in `docs/adr/` (copy `template.md`).

## UI work

- **iPhone = Mac.** Every feature and name on the Mac's pages is on the iPhone too, and nothing extra. Reuse the Mac's page
  component; adapt only the layout, in `frontend/src/phone/phone.css` (docs/design.md, "iPhone app").
- Follow [docs/design.md](docs/design.md) for colours, spacing, wording and layout.
- **Show a picture first.** Before building a UI change, make a mockup screenshot (a normal
  day and an empty day) and wait for the owner to pick.
- Add hover text (`title` or `data-tip`) to every icon button.

## Bigger features

Write a short spec first in `docs/specs/` (see [docs/specs/README.md](docs/specs/README.md)),
agree it, then build. To add a whole new module, use the `/new-module` command.

## Talking to the owner

Explain in simple words, one idea at a time, with a small text diagram when it helps.
She is learning; be patient and never assume background knowledge.
