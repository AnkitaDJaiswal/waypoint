import { useEffect, useState } from 'react';

type Toast = { id: number; message: string; undo?: () => void; ms: number };

let next = 1;

/** Shows a short message at the bottom of the screen, with an optional Undo button. */
export function toast(message: string, opts: { undo?: () => void; ms?: number } = {}) {
  window.dispatchEvent(new CustomEvent('toast', { detail: { id: next++, message, undo: opts.undo, ms: opts.ms ?? 5000 } }));
}

export default function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    const add = (e: Event) => {
      const t = (e as CustomEvent<Toast>).detail;
      setList((l) => [...l.slice(-2), t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), t.ms);
    };
    window.addEventListener('toast', add);
    return () => window.removeEventListener('toast', add);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          {t.undo && (
            <button onClick={() => { t.undo!(); setList((l) => l.filter((x) => x.id !== t.id)); }}>Undo</button>
          )}
        </div>
      ))}
    </div>
  );
}
