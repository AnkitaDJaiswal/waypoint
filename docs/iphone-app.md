<!--
  What is this file?
  How the iPhone app works, how to put it on the phone, and how to change it. Plain words first.
-->

# Waypoint on the iPhone

Now: Today, Daily Routines and Sync. The other pages follow (see the [spec](specs/2026-12-iphone-app.md)).

## How it fits together

```
 iPhone                                                   Mac
 the same kind of screens (React)                         screens (React)
      │  "PUT /api/routines/item/5/checks/…"                   │  the same requests
      ▼                                                        ▼
 PhoneServer  ── Routines (TypeScript rules)               Spring Boot ── RoutineCommands (Java rules)
      ▼                                                        ▼
 SQLite in the app, kept in the phone's storage            SQLite file
      │                                                        │
      └── waypoint-from-iphone.json ──► iCloud Drive ◄── waypoint-from-mac.json
                                        folder "Waypoint"
```

## First time

1. **Once, in GitHub:** repository Settings → Pages → Source: **GitHub Actions**. Every push to `main` then publishes the app.
2. **iPhone:** open the app's address in Safari, tap Share → **Add to Home Screen**, and open it from the icon.
3. **Mac:** Settings → **iPhone Sync** → on. If macOS asks to allow access to iCloud Drive, allow it.
4. **iPhone:** Get from Mac → iCloud Drive → Waypoint → `waypoint-from-mac.json`.

After that: tap **Send to Mac** on the phone now and then. The Mac picks the file up while Waypoint is open there.

## Adding a page

1. Show the Mac's own page component in `frontend/src/phone/screens/PhoneApp.tsx`. Same features and names, nothing extra.
2. Lay it out for the phone in `frontend/src/phone/phone.css`. Mouse-only actions need a finger twin (`hooks/useTouchGrid.ts`).
3. Write the page's rules in `frontend/src/phone/engine/` and add its requests to `orders.ts`.
4. Add its tables to `SyncTable.java` and `sync.ts`, and shared cases to `shared-tests/`.

When a page brings new tables into the sync file, add a migration too: both devices then ask for the same version instead
of quietly leaving rows out. Life areas and goals already sync, because Today shows where a task comes from.

## Changing a rule

1. Change it in Java, and in its TypeScript twin in `frontend/src/phone/engine/`.
2. Add a step to `shared-tests/routines.json` or `today.json` (or a case to `sync.json`) that shows the new behaviour.
3. Refill the answers from Java, and read the difference before committing it:
   `./mvnw -Dskip.frontend=true test -Dtest=SharedCasesTests -DargLine=-Dshared.record=true`
4. `cd frontend && npm test` checks that the phone gives the same answers.

| Java | TypeScript |
| --- | --- |
| `ListedRoutine`, `Tally`, `Streaks` | `routineRules.ts` |
| `RoutineMonthReader`, `RoutineMonthSetup`, `RoutineCommands` | `routines.ts` |
| `JdbcRoutineStore` | `routineStore.ts` |
| `Calendar` | `calendar.ts` |
| `Task`, `TaskService`, `TaskMoveService` | `tasks.ts` |
| `TaskRepository`, `Priorities` | `taskStore.ts`, `priorities.ts` |
| `PlanningViewService.day`, `PriorityService` (the day), `ReflectionService` | `days.ts` |
| `HealthService`, `HealthLog`, `HealthTargets`, `GoalCheck` | `health.ts` |
| `BrainDumpService`, `ActivityStreak` | `brainDump.ts`, `activityStreak.ts` |
| The controllers, `UndoRecordingFilter` (names on Undo) | `orders.ts` |
| `phonesync` module | `sync.ts` |

## In an interview

- **Same API contract, two implementations.** The screens talk to an interface; the Java server or the phone answers.
- **Offline-first.** Each device has all its data and works alone. Files carry the changes, and "last write wins" settles a clash.
- **Contract tests.** One file of cases runs against both rule sets.
- **Be honest about the cost:** the rules exist twice, and "last write wins" keeps one of two clashing edits, not both.
