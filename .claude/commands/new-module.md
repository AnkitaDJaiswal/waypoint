---
description: Add a new module to Waypoint (package, layers, migration, test, screen) following the project rules
argument-hint: <module name and one line about what it does>
---

<!--
  What is this file?
  A "slash command": a saved set of instructions for Claude. Typing  /new-module journal: a daily diary
  in Claude Code runs the steps below, so a new module is built the same careful way every time.
  It is like a checklist pinned to the kitchen wall: anyone who cooks follows the same steps.
  $ARGUMENTS below is replaced by whatever you type after /new-module.
-->

Add a new Waypoint module: **$ARGUMENTS**

Read `CLAUDE.md`, `docs/architecture.md` (section 4.1, layers) and an existing small module such as
`src/main/java/app/waypoint/braindump/` first, and copy its shape.

Steps:

1. **Spec first.** If there is no spec in `docs/specs/` for this module, draft one from the template in
   `docs/specs/README.md`, show it to the owner, and stop until she agrees.
2. **Package.** Create `src/main/java/app/waypoint/<name>/package-info.java` with
   `@org.springframework.modulith.ApplicationModule(displayName = "...")` and a one-line description.
3. **Layers**, each class with an "In plain words:" comment, package-private unless another module needs it:
   - `<Name>Controller`: HTTP only, under `/api/<name>`.
   - `<Name>Service`: the rules, `@Transactional`.
   - `<Name>Repository` + entity: the database.
   - Records for request and response shapes.
4. **Public API (only if another module needs it):** one `<Name>Api` class, the only public entry point.
5. **Database:** a new migration `V<next number>__<name>.sql`. Never edit old migrations.
   Undo triggers are added automatically; skip only non-user-data tables in `UndoHistory`.
6. **Test:** an API test in `src/test/java/app/waypoint/` covering create, read, update, delete.
7. **Screen (if needed):** `frontend/src/pages/<name>/`, calls through `frontend/src/api.ts`,
   a menu entry in `Sidebar.tsx`, styled per `docs/design.md`. Show a mockup before building.
8. **Check:** run `./mvnw -B -Dskip.frontend=true test` (includes `ModularityTests`) and fix anything that fails.
9. **Docs:** add the module to the module table in `README.md` and `docs/architecture.md`.
   If it needed a real design choice, add an ADR.

Finish with a short summary in plain words: what was added, where, and how to try it.
