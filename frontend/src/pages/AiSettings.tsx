import { useEffect, useState } from 'react';
import { aiApi, type AiStatus } from '../api';
import { aiChanged } from '../hooks/useAi';

export default function AiSettings() {
  const [s, setS] = useState<AiStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const load = () => {
    setChecking(true);
    aiApi.status().then(setS).catch((e: Error) => setError(e.message)).finally(() => setChecking(false));
  };
  useEffect(load, []);

  const save = (change: { enabled?: boolean; model?: string }) =>
    aiApi.settings(change).then((v) => { setS(v); aiChanged(); }).catch((e: Error) => setError(e.message));

  if (!s) return null;
  const models = Array.from(new Set([...s.recommended.map((r) => r.name), ...s.installedModels, s.model]));

  return (
    <div className="panel">
      <h2>Local AI</h2>
      <p className="muted small">
        Optional helpers: make a goal SMART, sort your brain dump, suggest today's top 3 and explain your trends.
        They run on this Mac through Ollama. Nothing you write is sent to the internet, and nothing is saved until you accept it.
      </p>

      <label className="task-row">
        <input type="checkbox" checked={s.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
        <span>Use local AI helpers</span>
      </label>

      {s.enabled && (
        <>
          <div className="ai-state">
            <span className={`state-dot ${s.ready ? 'ok' : 'warn'}`} aria-hidden />
            {s.ready && <span>Ready, using <b>{s.model}</b>.</span>}
            {!s.running && <span>Ollama isn't running on this Mac.</span>}
            {s.running && !s.modelInstalled && <span>Ollama is running, but <b>{s.model}</b> isn't downloaded yet.</span>}
            <button onClick={load} disabled={checking}>{checking ? 'Checking…' : 'Check again'}</button>
          </div>

          <label className="month-pick">
            <span>Model:</span>
            <select value={s.model} onChange={(e) => save({ model: e.target.value })}>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}{s.installedModels.some((i) => i === m || i === `${m}:latest`) ? '' : ' (not downloaded)'}
                </option>
              ))}
            </select>
          </label>
          <ul className="small muted model-notes">
            {s.recommended.map((r) => <li key={r.name}><b>{r.name}</b>: {r.note}</li>)}
          </ul>

          {!s.ready && (
            <div className="card setup">
              <b>One-time setup</b>
              <ol>
                {!s.running && (
                  <li>
                    Install Ollama from <a href="https://ollama.com/download" target="_blank" rel="noreferrer">ollama.com/download</a> (or
                    run <code>brew install ollama</code>), then open it. It sits in the menu bar.
                  </li>
                )}
                <li>
                  In Terminal, download the model once (only the model comes from the internet, none of your data goes out):
                  <pre><code>ollama pull {s.model}</code></pre>
                </li>
                <li>Click <b>Check again</b> above.</li>
              </ol>
            </div>
          )}
        </>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
