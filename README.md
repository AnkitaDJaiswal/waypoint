# Waypoint

A private, local-only life planner. Waypoint connects yearly SMART goals to milestones, weekly priorities and a daily page of checkboxes, tracks monthly routines, and shows week by week whether you are improving.

Everything runs on your own computer. There are no accounts, no cloud sync and no telemetry. The optional AI helpers use a model running locally through [Ollama](https://ollama.com), so nothing you write leaves your machine.

> Status: Phase 5 (vision board). Goals, milestones, month backlog, week board with top 5, Today page with top 3, brain dump, Cmd+K quick capture, monthly routine grid, progress dashboard and backup export/restore work, plus optional on-device AI helpers. A yearly vision board ties it together.

## Your data stays yours

- The app keeps all personal data in a **data folder outside this code folder**: `~/Waypoint/data` by default.
- The first time you start the app, it creates that folder and a fresh, empty database with four default life areas: Health, Career, Money, Relationships.
- If someone else clones this repository, they get their own empty database on their own computer. No personal data is ever part of the code.
- **Backups:** Settings → Export backup saves one zip with a copy of the database and a readable `data.json`. To restore, choose that zip under Settings and restart the app. Your current database is first kept as a safety copy in `backups/` inside the data folder.
- To keep your data somewhere else, set `WAYPOINT_DATA_DIR` before starting, for example `WAYPOINT_DATA_DIR=/Volumes/MyDisk/Waypoint ./mvnw spring-boot:run`.

## Local AI (optional)

Waypoint can use a small AI model that runs **on your own computer** through [Ollama](https://ollama.com). It helps you:

- turn a rough idea into a SMART goal with a number, a deadline and milestones,
- sort brain dump thoughts into tasks, goals or notes,
- pick today's top 3 from what you've planned,
- explain your weekly, monthly or quarterly trends in plain words.

The AI only suggests. Nothing is saved until you accept it on screen.

Setup, once:

1. Install Ollama from [ollama.com/download](https://ollama.com/download) (or `brew install ollama`) and open it.
2. Download a model: `ollama pull qwen3.5:4b` (about 3.4 GB, good on an 8 GB Mac). For a lighter, faster one: `ollama pull qwen3.5:2b`.
3. In Waypoint, open **Settings → Local AI** and click **Check again**. You can pick the model there or turn the helpers off.

Privacy: the app only talks to Ollama at `127.0.0.1:11434`. It refuses to start if `WAYPOINT_AI_URL` points anywhere other than this computer, so your notes can't be sent to another machine by a config change. The app works fully without Ollama; the AI buttons simply don't appear.

## Requirements

- Java 21 (for example `brew install openjdk@21` on macOS)
- An internet connection for the **first** build only, to download libraries. Node.js does not need to be installed; the build downloads its own copy.

## Run it

```bash
git clone <this repository>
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

## Develop

| Task | Command |
| --- | --- |
| Run all tests | `./mvnw verify` |
| Backend only, skipping the React build | `./mvnw spring-boot:run -Dskip.frontend=true` |
| Live-reloading screens (after `npm install` in `frontend/`) | `cd frontend && npm run dev`, then open <http://localhost:5173> |

### Structure

Waypoint is a **modular monolith**: one Spring Boot application split into modules that only talk to each other through their public parts. [Spring Modulith](https://spring.io/projects/spring-modulith) checks those boundaries in `ModularityTests`.

| Module | Package | Purpose | Phase |
| --- | --- | --- | --- |
| System | `app.waypoint.system` | Data folder, settings, system info, serving the screens | 0 |
| Goals | `app.waypoint.goals` | Life areas, yearly SMART goals, milestones, goal progress | 1 |
| Planning | `app.waypoint.planning` | Tasks, monthly backlog, week and day plans | 2 |
| Brain dump | `app.waypoint.braindump` | Free capture, turned into tasks or goals | 2 |
| Routines | `app.waypoint.routines` | Monthly routines and daily check-offs | 3 |
| Insights | `app.waypoint.insights` | Dashboard and weekly, monthly, quarterly trends | 3 |
| Backup | `app.waypoint.backup` | Export and import | 3 |
| AI | `app.waypoint.ai` | Local AI through Spring AI and Ollama (optional) | 4 |
| Vision board | `app.waypoint.vision` | Yearly vision boards | 5 |

- **Backend:** Java 21, Spring Boot 4, Spring Data JPA, SQLite, Flyway migrations in `src/main/resources/db/migration`.
- **Screens:** React with TypeScript, built by Vite in `frontend/` and packaged into the same jar.

Database changes are always made with a new numbered Flyway migration, never by editing an old one, so existing data upgrades safely.

## Troubleshooting

**"Port 8765 was already in use"**: another copy of Waypoint is probably still running. Press Ctrl+C in its Terminal window, or find it with `lsof -i :8765` and stop it with `kill <PID>`. To use a different port instead, start with `WAYPOINT_PORT=8766 ./mvnw spring-boot:run` and open <http://localhost:8766>. Run only one copy at a time, since both would share the same database.
