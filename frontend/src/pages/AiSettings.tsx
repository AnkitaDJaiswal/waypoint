import { useEffect, useState } from 'react';
import { aiApi, type AiProvider, type AiStatus } from '../api';
import { aiChanged } from '../hooks/useAi';

const LOCAL_LABEL = 'Local (Ollama on this Mac)';

export default function AiSettings() {
  const [s, setS] = useState<AiStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // A cloud provider waiting for the person to confirm that data will leave this computer.
  const [pending, setPending] = useState<AiProvider | null>(null);
  const [understood, setUnderstood] = useState(false);

  const load = () => {
    setChecking(true);
    aiApi.status().then(setS).catch((e: Error) => setError(e.message)).finally(() => setChecking(false));
  };
  useEffect(load, []);

  const save = (change: { enabled?: boolean; model?: string; provider?: AiProvider }) => {
    setError(null);
    return aiApi.settings(change).then((v) => { setS(v); aiChanged(); }).catch((e: Error) => setError(e.message));
  };

  const pick = (p: AiProvider) => {
    if (p === 'LOCAL') {
      setPending(null);
      save({ provider: 'LOCAL' });
    } else {
      setPending(p);
      setUnderstood(false);
    }
  };

  if (!s) return null;
  const models = Array.from(new Set([...s.recommended.map((r) => r.name), ...s.installedModels, s.model]));
  const label = (p: AiProvider | null) =>
    p === 'LOCAL' ? LOCAL_LABEL : s.cloud.find((c) => c.provider === p)?.label ?? '';
  const pendingOption = s.cloud.find((c) => c.provider === pending);

  return (
    <div className="panel">
      <h2>AI helpers</h2>
      <p className="muted small">
        Optional helpers: make a goal SMART, sort My Brain Dump, suggest today's top 3 and explain your trends.
        By default they run on this Mac through Ollama, and nothing you write is sent to the internet.
        Nothing is saved until you accept it.
      </p>

      <label className="task-row">
        <input type="checkbox" checked={s.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
        <span>Use AI helpers</span>
      </label>

      {s.enabled && (
        <>
          <div className="ai-state">
            <span className={`state-dot ${s.ready ? 'ok' : 'warn'}`} aria-hidden />
            {s.ready && (
              <span>
                Ready, answering with <b>{label(s.answeredBy)}</b> ({s.activeModel}).
                {s.answeredBy !== s.provider && <> {label(s.provider)} isn't available, so the local model is used.</>}
              </span>
            )}
            {!s.ready && <span>{s.problem}</span>}
            <button onClick={load} disabled={checking}>{checking ? 'Checking…' : 'Check Again'}</button>
          </div>

          <h3>Where the AI runs</h3>
          <div className="provider-list">
            <label className="task-row">
              <input type="radio" name="ai-provider" checked={s.provider === 'LOCAL' && !pending} onChange={() => pick('LOCAL')} />
              <span><b>{LOCAL_LABEL}</b>: private, nothing leaves this Mac. Recommended.</span>
            </label>
            {s.cloud.map((c) => (
              <label key={c.provider} className={`task-row ${c.configured ? '' : 'muted'}`}>
                <input
                  type="radio"
                  name="ai-provider"
                  disabled={!c.configured}
                  checked={pending ? pending === c.provider : s.provider === c.provider}
                  onChange={() => pick(c.provider)}
                />
                <span>
                  <b>{c.label}</b> ({c.model}): cloud, faster and smarter, needs internet.
                  {!c.configured && <> To offer it, set <code>{c.keyVariable}</code> before starting Waypoint.</>}
                </span>
              </label>
            ))}
          </div>

          {pendingOption && (
            <div className="card setup notice">
              <b>Send data to {pendingOption.label}?</b>
              <p className="small">
                Each time you ask for a suggestion, the text it needs is sent to {pendingOption.label}: for example the
                brain dump note, task and goal titles, or your weekly numbers. Your database and pictures stay on this
                Mac. If {pendingOption.label} can't be reached, Waypoint uses the local model instead.
              </p>
              <label className="task-row">
                <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
                <span>I understand this request data leaves my computer.</span>
              </label>
              <div className="row-actions">
                <button
                  className="primary"
                  disabled={!understood}
                  onClick={() => save({ provider: pendingOption.provider }).then(() => setPending(null))}
                >
                  Use {pendingOption.label}
                </button>
                <button onClick={() => setPending(null)}>Cancel</button>
              </div>
            </div>
          )}

          <h3>Local model {s.provider !== 'LOCAL' && <span className="muted small">(used when the cloud can't be reached)</span>}</h3>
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

          {!s.modelInstalled && (
            <div className="card setup">
              <b>One-time setup for the local model</b>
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
