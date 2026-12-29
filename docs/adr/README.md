# Architecture decision records

Each file here records one important decision: the situation, what was chosen, what was rejected, and what it costs. They follow the short format from Michael Nygard's [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

A decision is never edited after it is accepted. If it changes, a new record replaces it and the old one is marked **Superseded**.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-modular-monolith.md) | One modular monolith, with boundaries checked by Spring Modulith | Accepted |
| [0003](0003-module-communication-api-and-events.md) | Modules talk through small public APIs and events | Accepted |
| [0004](0004-sqlite-and-flyway.md) | SQLite with Flyway migrations, data kept outside the code | Accepted |
| [0005](0005-local-only-ai-with-ollama.md) | Optional AI runs locally through Ollama and only suggests | Accepted |
| [0006](0006-single-jar-with-react.md) | Ship one jar with the React app inside | Accepted |
| [0007](0007-undo-redo-with-sqlite-triggers.md) | Undo and redo for every change, recorded by SQLite triggers | Accepted |
| [0008](0008-optional-cloud-ai-providers.md) | Optional cloud AI (OpenAI, Claude), opt-in, falling back to local | Accepted |
| [0010](0010-iphone-app-with-its-own-rules-and-icloud-file-sync.md) | iPhone app with its own copy of the rules, synced by files in iCloud Drive | Accepted |

To add one, copy [template.md](template.md), give it the next number, and add it to the table.
