# 0010. iPhone app with its own copy of the rules, synced by files in iCloud Drive

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The owner wants the complete Waypoint on an iPhone, as the main device, working when the Mac is asleep or in another city. It must cost nothing: no Apple developer account, no rented server, and no third-party app. The Mac should catch up when Waypoint is opened there. Our Spring Boot server can't run on an iPhone.

## Decision

- **A Home Screen web app**, built from this repository and published as plain files on GitHub Pages. Only code is published, never data. A service worker keeps the files on the phone, so it opens offline.
- **The phone has its own small "server"** (`frontend/src/phone/engine/`): SQLite compiled to WebAssembly, set up with the same Flyway files, and the rules in TypeScript. It answers the same requests as the Java API, so screens and `api.ts` don't care who answers.
- **One set of test cases for both** (`shared-tests/`). The answers are written down from Java, and TypeScript must give exactly the same ones.
- **Sync by files, not by sharing the database.** Each device writes only its own file in iCloud Drive. A file holds every synced row with the time it last changed, plus deleted keys. The later change wins, row by row, and on a tie the Mac's row wins.
- **Triggers stamp the times**, like Undo (ADR 0007), so no page can forget. Changes Waypoint makes by itself (copying last month's list) get an empty, weakest time.
- **The phone numbers new rows -1, -2, …** and the Mac 1, 2, …, so they never clash.
- It is **off by default** on the Mac, makes a safety copy first, and one sync is one Undo step.

## Alternatives considered

- **The database file itself in iCloud Drive:** two devices writing one SQLite file can damage it or create a second copy.
- **A cloud server:** always live and only one set of rules, but it costs money and puts personal data on a rented machine.
- **A native app:** stops opening after 7 days without the paid account, and needs every screen written again.
- **The Scriptable app:** syncs by itself, but all data would pass through a third-party app.

## Consequences

- Works anywhere, free, and the data stays on the owner's devices and in her own iCloud. This is a chosen exception to "nothing leaves the computer".
- **Rules exist twice for every page on the iPhone.** Every change to them must be made in Java and TypeScript; the shared cases catch a difference only where a case covers it.
- Syncing needs a tap on the phone; a web app can't use iCloud by itself.
- Both devices need the same database version. When they differ, sync stops and says which one to update.
- The later change wins by each device's clock, and for a whole row: renaming a routine on one and changing its streak pick on the other keeps only the later one.
- Made for one Mac and one iPhone. A second phone would reuse the same negative numbers.
