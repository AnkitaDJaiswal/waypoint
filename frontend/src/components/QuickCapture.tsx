import { useEffect, useRef, useState } from 'react';
import { api, todayIso } from '../api';

/** Cmd+K (or Ctrl+K) from any page: jot a thought into the brain dump, or add a task for today. */
export default function QuickCapture() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        setMessage(null);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);

  if (!open) return null;

  const save = async (asTask: boolean) => {
    if (!text.trim()) return;
    try {
      if (asTask) await api.createTask({ title: text.trim(), plannedDate: todayIso() });
      else await api.capture(text);
      setText('');
      setMessage(asTask ? 'Added to today.' : 'Saved to My Brain Dump inbox.');
      window.dispatchEvent(new Event(asTask ? 'tasks-changed' : 'braindump-changed'));
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  return (
    <div className="overlay" onClick={() => setOpen(false)}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Quick capture" onClick={(e) => e.stopPropagation()}>
        <h2>Quick Capture</h2>
        <textarea
          ref={box}
          rows={3}
          value={text}
          placeholder="A thought, an idea, a task…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              save(e.metaKey || e.ctrlKey);
            }
          }}
        />
        <div className="actions">
          <button className="primary" onClick={() => save(false)} disabled={!text.trim()}>My Brain Dump (Enter)</button>
          <button onClick={() => save(true)} disabled={!text.trim()}>Task for Today (Cmd+Enter)</button>
          <button onClick={() => setOpen(false)}>Close (Esc)</button>
        </div>
        {message && <p className="muted small">{message}</p>}
      </div>
    </div>
  );
}
