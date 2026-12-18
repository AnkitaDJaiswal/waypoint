import { useState } from 'react';
import { formatDate, myHealthApi, type ComingUp } from '../../../api';
import { toast } from '../../../components/Toast';
import { ItemWindow } from './HealthWindows';

const ICON: Record<string, string> = { CHECKIN: '⚖️', REVIEW: '🎬', TEST: '🧪', OTHER: '📌' };

/**
 * In plain words: the Coming Up list: dated things that are not daily, soonest first. "✓ Done" moves a repeating
 * item to its next date (a one-time item leaves the list). The check-in, review and test items open their window
 * instead, and are ticked when that window is saved. Double-click a title to change the item.
 */
export default function ComingUpCard({ items, onOpen, onChanged }: {
  items: ComingUp[];
  onOpen: (kind: 'CHECKIN' | 'REVIEW' | 'TEST') => void;
  onChanged: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState<ComingUp | null | 'new'>(null);
  const [leaving, setLeaving] = useState<number | null>(null);

  const done = async (i: ComingUp) => {
    if (i.kind !== 'OTHER') {
      onOpen(i.kind);
      return;
    }
    setLeaving(i.id);
    try {
      await myHealthApi.itemDone(i.id);
      toast(i.repeat === 'NONE' ? `✓ ${i.title} done` : `✓ ${i.title} done. Next: ${i.repeatText.toLowerCase()}`);
      await onChanged();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setLeaving(null);
    }
  };

  return (
    <div className="panel accent-teal mh-coming">
      <div className="panel-head">
        <h2 className="card-title">Coming Up</h2>
        <button className="link-button" onClick={() => setEditing('new')} title="Add something that comes back, like a check-up">+ Add</button>
      </div>
      {items.length === 0 ? (
        <p className="muted">Nothing coming up. Add things that come back, like a yearly check-up or a salon visit every 30 days.</p>
      ) : (
        <ul className="mh-coming-list">
          {items.map((i) => (
            <li key={i.id} className={`${i.daysLeft < 0 ? 'late' : i.daysLeft <= 3 ? 'soon' : ''} ${leaving === i.id ? 'leaving' : ''}`}>
              <span className="mh-coming-icon" aria-hidden>{ICON[i.kind]}</span>
              <span className="mh-coming-text" onDoubleClick={() => setEditing(i)} title="Double-click to change">
                <b>{i.title}</b>
                <small className="muted">{formatDate(i.dueDay)} · {i.repeatText}</small>
              </span>
              <span className={`mh-when ${i.daysLeft < 0 ? 'late' : ''}`}>{i.when}</span>
              <button className="mh-done" onClick={() => done(i)}
                title={i.kind === 'CHECKIN' ? 'Open the check-in' : i.kind === 'REVIEW' ? 'Play the review' : i.kind === 'TEST' ? 'Add the result' : 'Mark done'}>
                {i.kind === 'CHECKIN' ? 'Start' : i.kind === 'REVIEW' ? 'Play' : i.kind === 'TEST' ? 'Add' : '✓ Done'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mh-typed muted small">✏️ added and ticked here</p>
      {editing && <ItemWindow item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onChanged} />}
    </div>
  );
}
