# 0008. Optional cloud AI providers (OpenAI, Claude), opt-in, with local fallback

- **Status:** Accepted (extends [0005](0005-local-only-ai-with-ollama.md); local stays the default)
- **Date:** 2026-12-10

## Context

Local models on an 8 GB laptop are slow and sometimes give weaker suggestions. Some people would rather trade a
little privacy for faster, better answers from a cloud model. But Waypoint's promise is that personal data stays
on the computer, so that trade must be the person's explicit choice, never a side effect of a config change.

## Decision

The AI module talks to a `LanguageModel` interface with three implementations: `OllamaModel` (local),
`OpenAiModel` and `ClaudeModel` (cloud, through Spring AI's OpenAI and Anthropic modules).

- **Strategy:** `ModelSelector` picks the implementation from the provider chosen in Settings (`LOCAL` by default).
- **Chain of responsibility:** when a cloud provider is chosen, the selector builds
  `FallbackModel(cloud, local)`. If the cloud call fails (offline, outage, timeout), the same request goes to
  the local model. The chain never goes the other way: a local failure never sends data to the cloud.
- **Two gates for the cloud:** the API key must be set as an environment variable before starting
  (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`), and the person must pick the provider in Settings and tick
  "I understand this request data leaves my computer". Without a key the option is greyed out and the server
  refuses it.
- Keys live only in environment variables, never in the code, database or logs (the properties record masks
  them in `toString`). Cloud calls have a 30 second timeout and one retry.
- Structured answers use each provider's native JSON-schema output, so `AiService` code is the same for all three.

## Alternatives considered

- **Cloud only:** breaks the privacy promise and the offline use case.
- **Pick the provider only in `application.properties`:** a config file change could silently send data out;
  a visible opt-in in Settings is clearer.
- **Local first, cloud as fallback:** would send data out exactly when the person thinks they are local.
- **Calling vendor SDKs directly:** Spring AI gives one `ChatClient` API and structured output for all three.

## Consequences

- Adding another provider is one subclass of `CloudModel` plus an enum value (open/closed).
- `AiService` stays unaware of vendors; tests use fakes and stand-in HTTP servers, never real APIs.
- The jar is larger (OpenAI and Anthropic SDKs). The README must explain clearly what leaves the computer.
