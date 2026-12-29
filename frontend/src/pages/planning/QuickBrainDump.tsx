import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type BrainDumpEntry } from '../../api';
import FoldCard from '../../components/FoldCard';

/**
 * A small box to get a thought out of your head without leaving the page, with everything written
 * on this day listed underneath. You write on today's page only; other days show what was saved then.
 */
export default function QuickBrainDump({ date, isToday }: { date: string; isToday: boolean }) {
  const [text, setText] = useState('');
  const [entries, setEntries] = useState<BrainDumpEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api.brainDumpOn(date).then(setEntries).catch(() => undefined), [date]);
  useEffect(() => {
    load();
    window.addEventListener('braindump-changed', load);
    return () => window.removeEventListener('braindump-changed', load);
  }, [load]);

  return (
    <FoldCard
      id="dump"
      title="My Brain Dump"
      count={entries.length > 0 && `${entries.length} saved ${isToday ? 'today' : 'this day'}`}
      emptyCount="Nothing yet"
      className="quick-dump"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        try {
          await api.capture(text);
          setText('');
          setError(null);
          window.dispatchEvent(new Event('braindump-changed'));
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      {isToday && (
        <>
          <textarea
            rows={2}
            placeholder="Anything on your mind? Write it here and sort it later."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="actions">
            <button type="submit" disabled={!text.trim()}>Save to Inbox</button>
            {error && <span className="error-text">{error}</span>}
          </div>
        </>
      )}
      {entries.length > 0 ? (
        <ul className="dump-day-list">
          {entries.map((e) => (
            <li key={e.id}>
              {e.text}
            </li>
          ))}
        </ul>
      ) : (
        !isToday && <p className="empty">Nothing was written in My Brain Dump on this day.</p>
      )}
      {entries.length > 0 && <p className="muted small"><Link to="/braindump">Open My Brain Dump</Link> to sort these.</p>}
    </FoldCard>
  );
}
