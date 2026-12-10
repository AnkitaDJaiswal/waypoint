# 0005. Optional AI runs locally through Ollama and only suggests

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

AI is useful here: turning a rough idea into a SMART goal, sorting brain dump notes, suggesting today's top 3, explaining trends in plain words, and giving vision board ideas. But the data is personal (health, money, relationships), and a hard requirement is that **nothing leaves the device**. The target laptop has 8 GB of memory, and people who clone the repository may not want AI at all.

## Decision

- Use [Spring AI](https://spring.io/projects/spring-ai) with **[Ollama](https://ollama.com) running on the same computer**, with a small model (`qwen3.5:4b` by default, `qwen3.5:2b` for lighter machines).
- **Local only, enforced in code:** `AiProperties` refuses to start the app if `waypoint.ai.base-url` points anywhere other than a loopback address, and the HTTP client ignores proxy settings. A configuration mistake can't send notes to another machine.
- **Optional:** if Ollama isn't running, every screen still works and the AI buttons simply don't appear.
- **Suggest, never write:** AI endpoints return suggestions only. Saving happens when the person clicks accept, which is an ordinary, undoable change.
- **Structured output:** the model gets a JSON schema (Ollama's `format`), so answers parse into Java records instead of free text.
- The model sits behind a small `LocalModel` interface; `OllamaLocalModel` is the real one and tests use a fake.

## Alternatives considered

- **A cloud AI API:** better models, but breaks the privacy requirement and needs an API key.
- **Running a model inside the JVM:** no extra install, but heavy on memory and much harder to swap models.

## Consequences

- Full privacy, no keys, no costs, and it works offline.
- Small local models are slower and less capable than cloud models, so prompts are kept short and focused, and output is constrained by schema.
- The `LocalModel` interface (dependency inversion) keeps AI code testable without a running model, and makes changing the provider a one-class change.
