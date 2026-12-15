# Waypoint

[![CI](https://github.com/AnkitaDJaiswal/waypoint/actions/workflows/ci.yml/badge.svg)](https://github.com/AnkitaDJaiswal/waypoint/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange)
![Spring Boot 4](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57)

**A private, local-only life planner.** Waypoint connects yearly SMART goals to milestones, a Month Planner (monthly goals and backlog), weekly priorities and a daily page of checkboxes. It tracks monthly routines and shows, week by week, whether you are improving. About five minutes in the morning and five in the evening.

Everything runs on your own computer: no accounts, no cloud sync, no telemetry. The optional AI helpers use a small model running locally through [Ollama](https://ollama.com), so nothing you write leaves your machine.

<p align="center">
  <img src="docs/images/waypoint-tour.gif" alt="A short tour: ticking routines and tasks on Today, then the Week, Dashboard and Vision Board pages" width="880">
</p>

> **For reviewers:** Waypoint is a full-stack app built from scratch with enterprise patterns: a modular monolith with enforced module boundaries, event-driven decoupling, Flyway-managed schema, cross-cutting undo/redo, dependency inversion for the AI provider, and CI on every push. Start with [Architecture](docs/architecture.md) and the [decision records](docs/adr/README.md).

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Architecture at a glance](#architecture-at-a-glance)
- [Tech stack](#tech-stack)
- [Run it](#run-it)
- [Your data stays yours](#your-data-stays-yours)
- [Local AI (optional)](#local-ai-optional)
- [Develop](#develop)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)

## What it does

| Area | Features |
| --- | --- |
| **Goals** | Life areas (Health, Career, Money, Relationships, your own), yearly SMART goals with a number and a deadline, milestones, small step tasks, a progress log |
| **Planning** | Month Planner (goals tab + backlog planning tab), each week opened big with its top 5 and days Mon to Sun, a Today page with your top 3 plus other tasks, drag to reorder, move tasks between days and weeks (nothing moves by itself) |
| **Daily Routines** | Pick routines each month, tick them off in a daily grid, mark rest days, see streaks and compare with last month |
| **Today's Health** | One slim line on Today: tap water glasses (sky blue), wake-up and sleep time, total calories, protein intake, total steps count and a weekly weight, each against your own targets |
| **Reflection** | Rate your day (1 to 5 stars) and a one-line note, an app streak |
| **Dashboard** | "Am I improving?": tasks done vs planned, top 5 completion, routines by life area, goal trend lines, weekly, monthly or quarterly |
| **Vision board** | One board per year, tiles linked to goals, your own pictures |
| **Brain dump** | Capture any thought (also with Cmd+K), later turn it into a task, a goal or a note |
| **Safety nets** | Undo and redo on every page, one-click backup to a zip, safe restore |
| **AI helpers** | Write a SMART goal from a rough idea, sort brain dump notes, suggest today's top 3, explain your trends, suggest vision board ideas. Runs locally by default; OpenAI or Claude only if you opt in. It only suggests; you accept |

## Screenshots

| Today | A week, opened big |
| --- | --- |
| [![Today page](docs/images/today.png)](docs/images/today.png) | [![A week opened big in the Month Planner](docs/images/week.png)](docs/images/week.png) |
| **Dashboard** | **Daily Routines** |
| [![Dashboard](docs/images/dashboard.png)](docs/images/dashboard.png) | [![Routines grid](docs/images/routines.png)](docs/images/routines.png) |
| **Goal detail** | **Vision board** |
| [![Goal detail](docs/images/goal-detail.png)](docs/images/goal-detail.png) | [![Vision board](docs/images/vision-board.jpg)](docs/images/vision-board.jpg) |

Screenshots use made-up demo data.

## Architecture at a glance

One Spring Boot application, split into eleven modules that only talk through small public APIs and events. [Spring Modulith](https://spring.io/projects/spring-modulith) checks those boundaries in a test, so breaking them fails the build.

```mermaid
flowchart LR
    browser["Browser<br/>React + TypeScript"] -- "JSON /api" --> server
    subgraph server["waypoint.jar on 127.0.0.1:8765"]
        direction TB
        core["Goals · Planning · Routines"]
        more["Insights · Vision board · Brain dump"]
        cross["AI helpers · Backup · History (undo) · System"]
        core ~~~ more ~~~ cross
    end
    server --> db[("SQLite<br/>~/Waypoint/data")]
    server -. "optional, loopback only" .-> ollama["Ollama<br/>local model"]
```

| Document | What is inside |
| --- | --- |
| [Architecture (HLD and LLD)](docs/architecture.md) | System context, module graph, layers, class diagrams, sequence diagrams for key flows, the data model, design principles and testing strategy |
| [Architecture decision records](docs/adr/README.md) | Why a modular monolith, how modules communicate, why SQLite and Flyway, why local AI, why one jar, how undo works |

**Design highlights**

- **Modular monolith**, not microservices: simple to run as one process, but each module owns its code and tables ([ADR 0002](docs/adr/0002-modular-monolith.md)).
- **Events between modules**: Goals publishes `MilestonesRemoved` and Planning reacts, so there are no dependency cycles ([ADR 0003](docs/adr/0003-module-communication-api-and-events.md)).
- **Schema as code**: ten numbered Flyway migrations; Hibernate never changes the schema ([ADR 0004](docs/adr/0004-sqlite-and-flyway.md)).
- **Privacy enforced in code**: the server binds to `127.0.0.1`, and the app refuses to start if the AI address isn't on this computer ([ADR 0005](docs/adr/0005-local-only-ai-with-ollama.md)).
- **Undo for everything** from one module, using a request filter and SQLite triggers, with no undo code in the feature modules ([ADR 0007](docs/adr/0007-undo-redo-with-sqlite-triggers.md)).

## Tech stack

| Layer | Choice |
| --- | --- |
| Language and runtime | Java 21 |
| Backend | Spring Boot 4.2 (Web MVC, Data JPA, Validation), Spring Modulith 2.2 |
| Database | SQLite (one file), Flyway migrations, Hibernate community SQLite dialect |
| AI (optional) | Spring AI 2.1 with Ollama, structured JSON output |
| Frontend | React 19, TypeScript, React Router, Vite, built into the jar by `frontend-maven-plugin` |
| Tests | JUnit 5, Spring Boot Test with MockMvc, Spring Modulith verification |
| CI | GitHub Actions: tests and a full React + jar build on every push and pull request |

## Run it

You need **Java 21** (for example `brew install openjdk@21` on macOS) and an internet connection for the **first** build only, to download libraries. Node.js doesn't need to be installed; the build downloads its own copy.

```bash
git clone https://github.com/AnkitaDJaiswal/waypoint.git
cd waypoint
./mvnw spring-boot:run
```

Then open <http://localhost:8765>. The app only listens on your own computer, not on your network.

To build a single runnable file instead:

```bash
./mvnw package
java -jar target/waypoint-0.1.0-SNAPSHOT.jar
```

Settings shows where your data folder is.

### As a Mac app (double-click to start)

On a Mac you can turn Waypoint into an app in your Applications folder, so you never need Terminal to start it:

```bash
./mac/build-mac-app.sh
```

This makes `~/Applications/Waypoint.app` with its own Dock icon. Double-click it (or find it with Spotlight) and it starts the server in the background and opens Waypoint in your browser. Click the Dock icon again to reopen the page. Right-click the Dock icon and choose **Quit** to stop the server. Run the script again after you pull new code. Your data stays in `~/Waypoint/data`, so rebuilding the app never touches it. If it does not start, the log is in `~/Waypoint/logs/waypoint.log`. Why it works this way: [ADR 0009](docs/adr/0009-mac-launcher-app.md).

## Your data stays yours

- All personal data lives in a **data folder outside this code folder**: `~/Waypoint/data` by default.
- The first start creates that folder and a fresh, empty database with four default life areas: Health, Career, Money, Relationships.
- Anyone who clones this repository gets their own empty database on their own computer. No personal data is ever part of the code.
- **Backups:** Settings → Export backup saves one zip with a copy of the database, your pictures and a readable `data.json`. To restore, choose that zip under Settings and restart the app. Your current database is first kept as a safety copy in `backups/` inside the data folder.
- To keep your data somewhere else, set `WAYPOINT_DATA_DIR` before starting, for example `WAYPOINT_DATA_DIR=/Volumes/MyDisk/Waypoint ./mvnw spring-boot:run`.

## Local AI (optional)

Waypoint can use a small AI model that runs **on your own computer** through [Ollama](https://ollama.com). It helps you:

- turn a rough idea into a SMART goal with a number, a deadline and milestones,
- sort brain dump thoughts into tasks, goals or notes,
- pick today's top 3 from what you've planned,
- explain your weekly, monthly or quarterly trends in plain words,
- come up with a theme and ideas for your vision board.

The AI only suggests. Nothing is saved until you accept it on screen.

Setup, once:

1. Install Ollama from [ollama.com/download](https://ollama.com/download) (or `brew install ollama`) and open it.
2. Download a model: `ollama pull qwen3.5:4b` (about 3.4 GB, good on an 8 GB Mac). For a lighter, faster one: `ollama pull qwen3.5:2b`.
3. In Waypoint, open **Settings → AI helpers** and click **Check again**. You can pick the model there or turn the helpers off.

Privacy: the app only talks to Ollama at `127.0.0.1:11434`. It refuses to start if `WAYPOINT_AI_URL` points anywhere other than this computer, so your notes can't be sent to another machine by a config change. The app works fully without Ollama; the AI buttons simply don't appear.

### Cloud AI (optional, off by default)

If you want faster or stronger answers, Waypoint can use OpenAI or Claude instead. This sends the text of each AI request (for example a brain dump note, or task and goal titles) to that company, so it needs two steps from you:

1. Set the API key in your shell before starting Waypoint, for example `export ANTHROPIC_API_KEY=...` or `export OPENAI_API_KEY=...`. Keys are read from environment variables only; never put one in a file in this repo.
2. In **Settings → AI helpers → Where the AI runs**, pick the provider and confirm.

If the cloud can't be reached, Waypoint falls back to the local Ollama model. Change the models with `WAYPOINT_OPENAI_MODEL` or `WAYPOINT_CLAUDE_MODEL`. See [ADR 0008](docs/adr/0008-optional-cloud-ai-providers.md).

## Develop

| Task | Command |
| --- | --- |
| Run all tests | `./mvnw verify` |
| Backend tests only, skipping the React build (what CI runs) | `./mvnw -Dskip.frontend=true test` |
| Backend only, skipping the React build | `./mvnw spring-boot:run -Dskip.frontend=true` |
| Live-reloading screens (after `npm install` in `frontend/`) | `cd frontend && npm run dev`, then open <http://localhost:5173> |

Database changes are always made with a new numbered Flyway migration, never by editing an old one, so existing data upgrades safely. Significant design changes come with a new [ADR](docs/adr/README.md).

## Project structure

```text
waypoint/
├── .github/workflows/ci.yml        CI: tests + full build on every push
├── docs/
│   ├── architecture.md             HLD and LLD with Mermaid diagrams
│   ├── adr/                        Architecture decision records
│   └── images/                     Screenshots and the tour GIF
├── frontend/                       React + TypeScript (Vite)
│   └── src/pages/                  One folder per area: planning, goals, routines, ...
├── src/main/java/app/waypoint/
│   ├── goals/                      Life areas, SMART goals, milestones, progress
│   ├── planning/                   Tasks, backlog, week and day plans
│   ├── routines/                   Monthly routines and daily checks
│   ├── braindump/                  Free capture
│   ├── health/                     Today's Health: water, sleep, food, steps, weight
│   ├── insights/                   Dashboard trends (read-only)
│   ├── vision/                     Yearly vision boards
│   ├── ai/                         AI through Spring AI: local Ollama, optional OpenAI / Claude
│   ├── backup/                     Export and safe restore
│   ├── history/                    Undo and redo (SQLite triggers)
│   └── system/                     Data folder, settings, clock, errors, SPA routing
├── src/main/resources/db/migration Flyway migrations V1 to V10
└── src/test/java/app/waypoint/     API, safety, unit and modularity tests
```

| Module | Package | Purpose |
| --- | --- | --- |
| System | `app.waypoint.system` | Data folder, settings, system info, serving the screens |
| Goals | `app.waypoint.goals` | Life areas, yearly SMART goals, milestones, goal progress |
| Planning | `app.waypoint.planning` | Tasks, monthly backlog, week and day plans |
| Brain dump | `app.waypoint.braindump` | Free capture, turned into tasks or goals |
| Health | `app.waypoint.health` | Today's Health numbers and the owner's health targets |
| Routines | `app.waypoint.routines` | Monthly routines, daily check-offs and rest days |
| Insights | `app.waypoint.insights` | Dashboard and weekly, monthly, quarterly trends |
| Backup | `app.waypoint.backup` | Export and import |
| AI | `app.waypoint.ai` | AI through Spring AI: local Ollama by default, optional OpenAI or Claude |
| Vision board | `app.waypoint.vision` | Yearly vision boards |
| History | `app.waypoint.history` | Undo and redo for every change |

## Troubleshooting

**"Port 8765 was already in use"**: another copy of Waypoint is probably still running. Press Ctrl+C in its Terminal window, or find it with `lsof -i :8765` and stop it with `kill <PID>`. To use a different port instead, start with `WAYPOINT_PORT=8766 ./mvnw spring-boot:run` and open <http://localhost:8766>. Run only one copy at a time, since both would share the same database.
