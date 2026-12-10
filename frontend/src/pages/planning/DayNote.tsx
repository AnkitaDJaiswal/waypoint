import { useState } from 'react';

/** From this hour, today's page offers the "one line about today" link. Earlier days offer it any time. */
const EVENING_HOUR = 17;

/**
 * "One line about today": stays out of the way until you click it. On today's page the link appears
 * in the evening only, so the morning check-in stays clean. A saved line shows as text; click it to edit.
 */
export default function DayNote({ date, note, isToday, onSave }: { date: string; note: string | null; isToday: boolean; onSave: (text: string) => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note ?? '');
  const evening = new Date().getHours() >= EVENING_HOUR;

  if (!editing) {
    if (note) {
      return (
        <button type="button" className="day-note-text" title="Click to edit" onClick={() => { setText(note); setEditing(true); }}>
          “{note}” <span className="muted small">✎</span>
        </button>
      );
    }
    if (isToday && !evening) return null;
    return (
      <button type="button" className="link-button day-note-link" onClick={() => { setText(''); setEditing(true); }}>
        ✎ Add one line about {isToday ? 'today' : 'this day'}
      </button>
    );
  }

  const save = async () => {
    await onSave(text);
    setEditing(false);
  };
  return (
    <form className="day-note-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <input
        autoFocus
        maxLength={280}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); }}
        placeholder={isToday ? 'What went well today? One line is enough.' : 'One line about this day'}
        aria-label={`One line about ${date}`}
      />
      <button type="submit" className="primary">Save</button>
      <button type="button" className="link-button" onClick={() => setEditing(false)}>Cancel</button>
    </form>
  );
}
