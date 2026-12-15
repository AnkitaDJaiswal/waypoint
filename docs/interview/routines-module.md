<!--
  What is this file?
  A short, honest guide to explaining the Routines module in an interview: which OOP and SOLID ideas
  it uses, where exactly in the code, and one sentence to say for each. Plain words first.
-->

# Routines module: how to explain it

The Daily Routines page shows a month of routines as a tick grid, with **rest days** (days a routine doesn't
apply) that never count. The code lives in `src/main/java/app/waypoint/routines/`.

## 1. The classes, as a restaurant

```
 screen ──HTTP──► RoutinesController          the waiter: takes the order, no rules
                     │            │
              read   ▼            ▼  change
        RoutineMonthReader    RoutineCommands   the chefs: one cooks "show", one cooks "change"
                     │   ▲        │
                     │   └────────┤  (commands hand back a fresh page from the reader)
                     ▼            ▼
              RoutineMonthSetup                  prepares a new month (copies last month's list)
                     │
                     ▼
               «interface» RoutineStore          the store-room door: plain questions, no SQL
                     ▲
               JdbcRoutineStore                  the store-room itself: all SQL, SQLite

 Small helpers with one job each:
   ListedRoutine   one routine in one month: "which days count?"
   RestRule        «interface» "does this rule rest on that day?"
     ├ WeeklyRest      every Saturday and Sunday
     └ SingleDayRest   25 December
   Tally           a score card: done / possible, and the %
   Streaks         counts days in a row, stepping over rest days
   RoutinesApi     the public door other modules use (the Dashboard)
```

## 2. SOLID, with the exact place in the code

| Principle | Where | Say it like this |
| --- | --- | --- |
| **S**ingle responsibility | `RoutineMonthReader` only reads, `RoutineCommands` only changes, `RoutineMonthSetup` only prepares a month, `JdbcRoutineStore` only talks SQL | "Each class has one reason to change. A new screen number touches the reader; a new rule touches the commands." |
| **O**pen/closed | `RestRule` with `WeeklyRest` and `SingleDayRest` | "To add 'every second Saturday' I add one new class. No existing class changes." |
| **L**iskov substitution | Any `RestRule` can stand in for another in `ListedRoutine.isRest` | "The caller never checks which kind of rule it has; every rule keeps the same promise." |
| **I**nterface segregation | `RoutinesApi` has one method, `progress(from, to)` | "The Dashboard sees only what it needs, not the whole routines module." |
| **D**ependency inversion | Reader and commands depend on the `RoutineStore` interface, not on `JdbcRoutineStore` | "High-level rules don't depend on SQL. I could swap the database, or use an in-memory store in a test, without touching the rules." |

## 3. OOP ideas

- **Encapsulation:** everything in the package is package-private. Only `RoutinesApi` and `Tally` are public.
  Spring Modulith's `ModularityTests` fails the build if another module reaches inside.
- **Abstraction:** `RoutineStore` says *what* is stored, not *how*.
- **Polymorphism:** `RestRule.restsOn(day)` runs different code for a weekly rule and a single-day rule.
- **Immutability:** `ListedRoutine`, `Tally`, `WeeklyRest`, `SingleDayRest`, `RoutineRow` and `MonthView` are Java
  records. The rules even copy their sets in the constructor, so nobody can change a rule after it is made.
- **Composition:** a `ListedRoutine` *has* rest rules (`restRules()`), rather than inheriting from them.

## 4. Data structures and speed (DSA)

- **HashSet** for ticked days and single rest days: "was 12 Dec ticked?" is one step, **O(1)**.
- **EnumSet** for weekdays: the seven days stored as seven bits, the fastest set Java has for an enum.
- **HashMap grouping**: rows from one query are grouped per routine (`routine id → its days`).
- **The N+1 query fix**: streaks used to cost 2 database queries per routine (64 for 32 routines). Now the
  ticks and history of *all* routines come from 2 queries with `IN (...)`, and each streak is a walk back
  over the days in memory. Database trips: from 2N+1 to a constant. The id lists are passed as **named
  parameters** (`in (:ids)` with `NamedParameterJdbcTemplate`), never glued into the SQL text, which is the
  textbook guard against SQL injection.
- **Single source of truth**: the counting rule lives in one method, `ListedRoutine.counts(day, ticks)`. The
  server also scores every day (`DayCount`: done of counted, who is resting) and the screens (Today ring,
  summary card, Month Planner dots) only display it, so a rule change is made in one place.
- **Streak walk** (`Streaks.count`): start at today (or yesterday while today isn't ticked), step back one day
  at a time; a tick adds one, a rest day is skipped, the first miss stops. **O(d)**, d = days walked.

## 5. How it is tested

- `ListedRoutineTests`, `StreaksTests`: plain unit tests, no database, the rules on their own.
- `RoutineRestDaysTests`, `RoutinesAndInsightsTests`: the real API end to end (unticked rest days
  aren't counted, ticked ones count as done, carry over, streaks step over them, the Dashboard agrees).
- `ModularityTests`: module boundaries hold.

## 6. A 30-second answer

> "Routines is one module of a Spring Boot modular monolith. The controller only maps HTTP. Reading and
> changing are separate classes, and both depend on a `RoutineStore` interface, so the rules never see SQL.
> Rest days are a small `RestRule` interface with two implementations, so new kinds of rest day are a new
> class, not an edit. Counting lives in one place, `ListedRoutine`, and other modules get the numbers
> through a one-method public API, so the page and the Dashboard can't disagree. I also removed an N+1
> query in the streaks by batch-loading and using hash sets for O(1) lookups."
