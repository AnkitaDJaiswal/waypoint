import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';

/** A small box to get a thought out of your head without leaving the page. */
export default function QuickBrainDump() {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="panel accent-violet quick-dump"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        try {
          await api.capture(text);
          setText('');
          setSaved(true);
          setError(null);
          window.dispatchEvent(new Event('braindump-changed'));
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <h2>My Brain Dump</h2>
      <textarea
        rows={2}
        placeholder="Anything on your mind? Write it here and sort it later."
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
      />
      <div className="actions">
        <button type="submit" disabled={!text.trim()}>Save to Inbox</button>
        {saved && <span className="muted small">Saved. <Link to="/braindump">Open inbox</Link></span>}
        {error && <span className="error-text">{error}</span>}
      </div>
    </form>
  );
}
