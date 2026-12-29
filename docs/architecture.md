# Waypoint architecture

This page explains how Waypoint is built, from the big picture down to classes and tables. Diagrams are written in [Mermaid](https://mermaid.js.org), so GitHub draws them and they change in the same pull request as the code.

- [1. Goals and constraints](#1-goals-and-constraints)
- [2. High-level design](#2-high-level-design)
- [3. Modules and their boundaries](#3-modules-and-their-boundaries)
- [4. Low-level design](#4-low-level-design)
- [5. Request flows](#5-request-flows)
- [6. Data model](#6-data-model)
- [7. Design principles in the code](#7-design-principles-in-the-code)
- [8. Testing strategy](#8-testing-strategy)
- [9. Where it could go next](#9-where-it-could-go-next)

The reasons behind each major choice are in the [architecture decision records](adr/README.md).

## 1. Goals and constraints

| Need | What it means for the design |
| --- | --- |
| Private by default | Runs only on `127.0.0.1`. No accounts, no telemetry. Optional iPhone Sync, off by default, uses files in the owner's own iCloud Drive ([ADR 0010](adr/0010-iphone-app-with-its-own-rules-and-icloud-file-sync.md)). AI must be on the same computer ([ADR 0005](adr/0005-local-only-ai-with-ollama.md)). |
| One command to run | One process and one file to ship; Java is the only install ([ADR 0006](adr/0006-single-jar-with-react.md)). |
| Personal data never in the repo | Data folder lives outside the code (`~/Waypoint/data`); every clone starts empty ([ADR 0004](adr/0004-sqlite-and-flyway.md)). |
| Keeps growing, phase by phase | Clear modules with enforced boundaries, so new areas (e.g. Finance) slot in ([ADR 0002](adr/0002-modular-monolith.md)). |
| Safe to change your mind | Undo and redo on every page ([ADR 0007](adr/0007-undo-redo-with-sqlite-triggers.md)), and backups you can restore. |
| Upgrades never lose data | Schema changes only through numbered Flyway migrations. |

## 2. High-level design

Everything runs inside the dashed box: one laptop.

```mermaid
flowchart LR
    user(["You"])

    subgraph device["Your computer (nothing crosses this line)"]
        direction LR
        browser["Browser<br/>React + TypeScript app"]

        subgraph jar["waypoint.jar on 127.0.0.1:8765"]
            direction TB
            static["Static files<br/>(built React app)"]
            api["REST API /api/**<br/>Spring Boot 4, Java 21"]
            modules["Business modules<br/>Goals, Planning, Routines, ..."]
            api --> modules
        end

        subgraph data["Data folder ~/Waypoint/data"]
            db[("waypoint.db<br/>SQLite")]
            pics[["vision/<br/>pictures"]]
            backups[["backups/"]]
        end

        ollama["Ollama on 127.0.0.1:11434<br/>small local model (optional)"]

        browser -- "page load" --> static
        browser -- "JSON over HTTP" --> api
        modules -- "JPA / JDBC" --> db
        modules --> pics
        modules --> backups
        modules -. "Spring AI, loopback only" .-> ollama
    end

    user --> browser
```

**Key points**

- **One deployable.** Maven builds the React app into the Spring Boot jar. The same server serves the screens and the API, so there is no CORS and nothing else to install.
- **One database file.** SQLite with a single connection; a backup is a zip of the database plus pictures and a readable `data.json`.
- **AI is a side door, not a dependency.** If Ollama is not running, every screen works and the AI buttons are hidden. The app refuses to start if the AI address is not on this computer.

## 3. Modules and their boundaries

Waypoint is a **modular monolith**: one application, twelve modules, one package each under `app.waypoint`. Arrows mean "uses". [Spring Modulith](https://spring.io/projects/spring-modulith) checks this graph in `ModularityTests`, so a module that reaches into another module's internals, or creates a cycle, fails the build.

```mermaid
flowchart TD
    ai["AI helpers"]
    braindump["Brain dump"]
    backup["Backup"]
    vision["Vision board"]
    insights["Insights"]
    planning["Planning"]
    routines["Routines"]
    goals["Goals"]
    system["System"]
    history["History"]
    health["Health"]
    phonesync["Phone sync"]

    ai --> insights
    ai --> planning
    braindump --> planning
    backup --> vision
    vision --> goals
    insights --> goals
    insights --> planning
    insights --> routines
    planning --> goals
    goals -. "MilestonesRemoved event" .-> planning

    ai --> system
    braindump --> system
    backup --> system
    vision --> system
    planning --> system
    routines --> system
    routines --> phonesync
    phonesync --> system
    goals --> system
```

The dotted line is an **event**, not a dependency: Goals publishes `MilestonesRemoved` without knowing who listens, and Planning deletes the matching tasks. That is how the graph stays free of cycles ([ADR 0003](adr/0003-module-communication-api-and-events.md)). History depends on nothing; it watches every table through database triggers.

| Module | Package | Responsibility | Owns tables |
| --- | --- | --- | --- |
| Goals | `goals` | Life areas, yearly SMART goals, milestones, progress log | `life_area`, `goal`, `milestone`, `goal_progress_entry` |
| Planning | `planning` | Tasks, Month Planner, week top 5, day top 3, day rating and note | `task`, `week_priority`, `day_priority`, `day_rating`, `day_note` |
| Routines | `routines` | Monthly routine list, daily check grid, streaks | `routine`, `routine_month`, `routine_check`, `routine_month_plan` |
| Brain dump | `braindump` | Free capture, turn a note into a task or goal | `brain_dump_entry` |
| Health | `health` | Today's Health: water, wake and sleep times, calories, protein, steps, weekly weight, and targets that start on the day they are saved | `health_day`, `health_targets` |
| Vision board | `vision` | One board per year, tiles linked to goals, pictures | `vision_board`, `vision_tile` + `vision/` folder |
| Insights | `insights` | Weekly, monthly, quarterly trends and the month board. Reads only | none |
| AI helpers | `ai` | SMART goal help, brain dump sorting, suggested top 3, trend summaries, vision ideas | settings only |
| Backup | `backup` | Export a zip, restore it safely on the next start | none |
| History | `history` | Undo and redo for any change | `undo_step`, `undo_log`, `undo_state` |
| Phone sync | `phonesync` | Files to and from the iPhone app through iCloud Drive, "later change wins" ([how it works](iphone-app.md)) | `sync_stamp`, `sync_state` |
| System | `system` | Data folder, settings, clock, error replies, app streak, serving the React app | `app_setting`, `activity_day` |

Each module exposes only what others need: a small public API class (`GoalsApi`, `PlanningApi`) that returns plain records, and public event records. Everything else (entities, repositories, services, controllers) is package-private.

## 4. Low-level design

### 4.1 Layers inside a module

Every module follows the same shape. Think of a restaurant: the controller is the waiter taking the order, the service is the chef who knows the recipes (business rules), and the repository is the store room.

```mermaid
flowchart LR
    req["HTTP request"] --> f1["Servlet filters<br/>UndoRecordingFilter (history)<br/>ActivityStreak (system)"]
    f1 --> c["@RestController<br/>validates input, maps to DTOs"]
    c --> s["@Service<br/>business rules, @Transactional"]
    s --> r["Spring Data repository<br/>or JdbcTemplate"]
    r --> db[("SQLite")]
    s -. "public API call" .-> other["Another module's<br/>public API"]
    s -. "publishEvent" .-> ev["Event listeners<br/>in other modules"]
    c -. "exceptions" .-> err["ApiErrors<br/>@RestControllerAdvice"]
```

- **Controllers** only translate HTTP to method calls. Request bodies are Java `record`s validated with Bean Validation (`@NotBlank`, `@Min`, ...).
- **Services** hold the rules and the transaction boundary. Entities never leave a module; services return view records.
- **Errors** are turned into one consistent JSON shape by `ApiErrors` (for example `NotFoundException` becomes 404, `IllegalArgumentException` becomes 400).

### 4.2 Example: the Goals module

```mermaid
classDiagram
    direction LR
    class GoalsController {
        +create(GoalDetails) GoalDetail
        +update(id, GoalDetails) GoalDetail
        +logProgress(goalId, ProgressRequest) GoalDetail
        +addMilestone(goalId, MilestoneRequest)
    }
    class GoalService {
        -GoalRepository goals
        -MilestoneRepository milestones
        -ApplicationEventPublisher events
        -Clock clock
        +create(GoalDetails)
        +complete(id)
        +abandon(id, reason)
        +deleteMilestone(id)
    }
    class GoalsApi {
        <<public API>>
        +goals(year) List~GoalRef~
        +lifeAreas() List~Area~
        +trends(year, periodEnds) List~GoalTrend~
    }
    class GoalProgress {
        <<pure functions>>
        +currentValue(start, entries)$
        +percent(start, target, value)$
    }
    class Goal {
        <<entity>>
        title, year, metricUnit
        startValue, targetValue
        status: GoalStatus
    }
    class Milestone {
        <<entity>>
    }
    class ProgressEntry {
        <<entity>>
        kind: ProgressKind (ADD or SET)
    }
    class MilestonesRemoved {
        <<public event>>
        milestoneIds: List~Long~
    }

    GoalsController --> GoalService
    GoalService --> Goal
    GoalService --> Milestone
    GoalService --> ProgressEntry
    GoalService ..> MilestonesRemoved : publishes
    GoalService ..> GoalProgress
    GoalsApi ..> GoalProgress
    Goal "1" o-- "*" Milestone
    Goal "1" o-- "*" ProgressEntry
```

- `GoalProgress` is a set of pure functions (no Spring, no database), so the progress maths is unit tested directly in `GoalProgressTests`.
- `GoalsApi` is the only door other modules use. Insights and the vision board read goals through it and get simple records back.
- Deleting a milestone publishes `MilestonesRemoved`; Planning listens and removes the tasks under it.

The Planning module follows the same layering: a controller for pages (month, week, day) and one for tasks, services for tasks, priorities and day reflection, and `PlanningApi` as its public door (used by Brain dump to create tasks).

### 4.3 Example: the AI module and dependency inversion

```mermaid
classDiagram
    direction LR
    class AiController
    class AiService {
        +smartGoal(idea, area, year)
        +brainDump(entryId)
        +top3(date)
        +explain(period)
        +vision(year)
    }
    class LanguageModel {
        <<interface>>
        +provider() AiProvider
        +status() Status
        +structured(system, user, Class~T~) T
        +text(system, user) String
    }
    class ModelSelector {
        <<strategy>>
        +current() LanguageModel
    }
    class FallbackModel {
        <<chain of responsibility>>
        first, next
    }
    class OllamaModel {
        Spring AI ChatClient
        no proxy, loopback only
    }
    class CloudModel {
        <<abstract>>
        API key from env var
    }
    class OpenAiModel
    class ClaudeModel
    class FakeModel {
        <<test>>
    }
    class AiProperties {
        <<record>>
        baseUrl, defaultModel
        requireLocal(url)
    }
    AiController --> AiService
    AiService --> ModelSelector
    ModelSelector --> LanguageModel
    LanguageModel <|.. OllamaModel
    LanguageModel <|.. CloudModel
    CloudModel <|-- OpenAiModel
    CloudModel <|-- ClaudeModel
    LanguageModel <|.. FallbackModel
    LanguageModel <|.. FakeModel
    FallbackModel --> LanguageModel : first, next
    OllamaModel --> AiProperties
```

`AiService` depends on the `LanguageModel` interface, not on any vendor. `ModelSelector` picks the model from the provider chosen in Settings: local Ollama by default, or, after an explicit opt-in, OpenAI or Claude wrapped in a `FallbackModel` chain so that a failed cloud call is answered by the local model ([ADR 0008](adr/0008-optional-cloud-ai-providers.md)). Tests plug in fakes. `AiProperties` checks at startup that the Ollama address is a loopback address.

### 4.4 Cross-cutting: undo and redo

The History module adds undo to every module without any module knowing about it.

```mermaid
flowchart LR
    subgraph request["One changing request (POST / PUT / PATCH / DELETE)"]
        filter["UndoRecordingFilter<br/>opens a step: 'Delete task'"] --> controller["Controller and service<br/>change rows as usual"]
    end
    controller --> table[("data table")]
    table -- "AFTER INSERT / UPDATE / DELETE trigger" --> log[("undo_log<br/>reversing SQL")]
    undo["POST /api/history/undo"] --> run["Run the step's SQL<br/>newest first"]
    run --> table
    log --> run
```

## 5. Request flows

### 5.1 Any change you make (ticking a task done)

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant UI as React (Today page)
    participant F as UndoRecordingFilter
    participant C as TasksController
    participant S as Task service
    participant DB as SQLite
    You->>UI: tick "Long run: 8 km"
    UI->>F: PATCH /api/tasks/42 {status: DONE}
    F->>F: start undo step "Change task"
    F->>C: continue the request
    C->>S: update(42, DONE)
    S->>DB: UPDATE task SET status='DONE', done_date=today
    DB-->>DB: trigger writes reversing SQL to undo_log
    S-->>C: TaskView
    C-->>UI: 200 JSON
    F->>F: close the step
    UI->>UI: refresh progress bars, enable Undo
```

### 5.2 An AI suggestion

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant UI as React
    participant AI as AiService
    participant P as PlanningApi / Insights
    participant M as LanguageModel (Ollama by default)
    You->>UI: "Suggest my top 3"
    UI->>AI: POST /api/ai/top3/{date}
    AI->>P: read today's and this week's tasks
    AI->>M: prompt + JSON schema of the answer
    M-->>AI: JSON matching the schema
    AI-->>UI: suggestion only (nothing saved)
    You->>UI: accept
    UI->>UI: normal PUT /api/days/{date}/priorities (undoable)
```

The AI never writes data. Your accept click is an ordinary request, so it is validated and undoable like any other.

### 5.3 Backup and restore

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant B as BackupService
    participant R as RestoreOnStartup
    participant FS as Data folder
    You->>B: Export backup
    B->>FS: consistent copy of waypoint.db + vision/ + data.json
    B-->>You: waypoint-backup.zip
    You->>B: Restore (choose a zip)
    B->>FS: check it, stage as restore-pending.db
    B-->>You: "Restart to finish"
    Note over R,FS: next start, before the database opens
    R->>FS: move current db to backups/
    R->>FS: move restore-pending.db to waypoint.db
    R-->>R: Flyway upgrades it if it is from an older version
```

A restore never overwrites the open database. It is swapped in at the next start, and the old file is kept.

## 6. Data model

Built by Flyway migrations `V1` to `V10`. Inside a module, tables use real foreign keys. **Between modules, a table stores the other module's id without a foreign key** (dashed below), so each module owns its tables and the code checks the link. Day records are joined by date, not by id.

```mermaid
erDiagram
    life_area ||--o{ goal : "has"
    goal ||--o{ milestone : "has (cascade)"
    goal ||--o{ goal_progress_entry : "logs (cascade)"
    task ||--o{ week_priority : "top 5 (cascade)"
    task ||--o{ day_priority : "top 3 (cascade)"
    routine ||--o{ routine_month : "active in (cascade)"
    routine ||--o{ routine_check : "ticked on (cascade)"
    undo_step ||--o{ undo_log : "groups"

    milestone |o..o{ task : "stored id, MilestonesRemoved event"
    life_area |o..o{ task : "stored id"
    life_area |o..o{ routine : "stored id"
    goal |o..o{ vision_tile : "stored id, checked on save"
    vision_board ||..o{ vision_tile : "by year"
    task |o..o{ brain_dump_entry : "became"
    goal |o..o{ brain_dump_entry : "became"

    life_area {
        int id PK
        text name
        text color
        int archived
    }
    goal {
        int id PK
        int life_area_id FK
        int year
        text title
        real start_value
        real target_value
        text status
    }
    milestone {
        int id PK
        int goal_id FK
        text title
        text target_date
        text done_date
    }
    goal_progress_entry {
        int id PK
        int goal_id FK
        text entry_date
        text kind
        real amount
    }
    task {
        int id PK
        text title
        int milestone_id
        int life_area_id
        text plan_month
        text planned_week
        text planned_date
        text status
        text done_date
    }
    week_priority {
        text week PK
        int task_id PK, FK
        int position
    }
    day_priority {
        text day PK
        int task_id PK, FK
        int position
    }
    routine {
        int id PK
        text name
        int life_area_id
    }
    routine_check {
        int routine_id PK, FK
        text day PK
    }
    vision_tile {
        int id PK
        int year
        int goal_id
        text size
        text image_file
    }
```

Not drawn: `routine_month_plan`, `day_rating`, `day_note`, `activity_day`, `brain_dump_entry` columns, `vision_board` (theme per year), `app_setting`, `undo_state`.

## 7. Design principles in the code

| Principle or pattern | Where to see it |
| --- | --- |
| **Single responsibility** | Controllers only map HTTP; services hold rules; `GoalProgress` only does progress maths. Routines splits reading (`RoutineMonthReader`) from changing (`RoutineCommands`). |
| **Open/closed** | New modules react to `MilestonesRemoved` without changing Goals. New tables get undo automatically. A new kind of routine rest day is one new `RestRule` class. |
| **Dependency inversion** | `AiService` depends on the `LanguageModel` interface; Ollama, OpenAI and Claude are details behind it. Routine rules depend on the `RoutineStore` interface; SQL lives in `JdbcRoutineStore`. |
| **Interface segregation** | Other modules see `GoalsApi` (three read methods), not the whole `GoalService`; the Dashboard sees `RoutinesApi.progress` only. |
| **Encapsulation** | Entities, repositories and services are package-private; Spring Modulith fails the build if that is broken. |
| **Facade** | `GoalsApi` and `PlanningApi` are small facades over each module. |
| **Observer (events)** | `ApplicationEventPublisher` and `@EventListener` between Goals and Planning. |
| **Strategy** | `ProgressKind` ADD vs SET decides how a progress entry changes a goal's value. `ModelSelector` picks the `LanguageModel` (local, OpenAI, Claude) chosen in Settings. |
| **Template / chain of responsibility** | Servlet filters (`UndoRecordingFilter`, `ActivityStreak`) wrap every request. `FallbackModel` passes a failed cloud AI request on to the local model. `CloudModel` holds what OpenAI and Claude share. |
| **DTOs as records** | Request and view types are immutable Java `record`s; entities never leave a module. |
| **Testable time** | One `Clock` bean, so tests pin "today". |
| **Fail fast** | `AiProperties` refuses a non-local AI address at startup. |
| **No N+1 queries** | Routine streaks batch-load every routine's ticks with one `IN (...)` query and count in memory with hash sets. |

A worked example for interviews, module by module: [docs/interview/routines-module.md](interview/routines-module.md).

## 8. Testing strategy

| Kind | Examples | What it protects |
| --- | --- | --- |
| Architecture | `ModularityTests` | Module boundaries and no cycles; also writes PlantUML module diagrams to `target/spring-modulith-docs`. |
| API / integration | `GoalsApiTests`, `PlanningApiTests`, `RoutinesAndInsightsTests`, `HistoryApiTests`, `VisionApiTests`, `AiApiTests` | Real HTTP calls through MockMvc against a real SQLite database in a temporary folder. |
| Safety | `FreshInstallTests`, `DataSafetyTests`, `RestoreOnStartupTests` | An empty install works, data stays outside the code folder, restores never lose the old database. |
| Unit | `GoalProgressTests`, `CalendarTests`, `OllamaModelTests`, `CloudModelTests`, `FallbackModelTests` | Pure logic such as progress maths and ISO week arithmetic. |

[GitHub Actions](../.github/workflows/ci.yml) runs the tests and the full React + jar build on every push and pull request.

## 9. Where it could go next

These are deliberate "not yet" decisions, with the seam already in place:

- **Multi-user or sync:** add authentication and move from SQLite to PostgreSQL. Module boundaries and Flyway make the move contained.
- **Slow or remote listeners:** switch events to Spring Modulith's event publication registry (transactional outbox) so they are retried after a crash.
- **Extract a service:** a module's public API and events are already the contract a separate service would expose.
- **Finance module:** a new package with its own tables and a small public API, verified by the same modularity test.
