import { useState } from 'react';

/** A small "ask the local AI" button that shows it is thinking and reports a polite error. */
export default function AiButton({ label, busyLabel = 'Thinking…', onClick, className = '' }: {
  label: string;
  busyLabel?: string;
  onClick: () => Promise<void>;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="ai-action">
      <button
        type="button"
        className={`ai-button ${className}`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onClick();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span aria-hidden>✦</span> {busy ? busyLabel : label}
      </button>
      {error && <span className="error-text small">{error}</span>}
    </span>
  );
}
