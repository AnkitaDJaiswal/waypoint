/**
 * All calls to a language model, through Spring AI; optional (Phase 4).
 * Local Ollama by default; OpenAI or Claude only after an explicit opt-in in Settings.
 */
@org.springframework.modulith.ApplicationModule(displayName = "AI")
package app.waypoint.ai;
