import { useEffect, useRef, useState } from 'react';
import type { RoutineRow } from '../../api';

/** The most routines "My Streaks" can show (the server checks the same limit). */
export const MAX_STREAK_PICKS = 3;

/**
 * In plain words: the small window behind "✎ Choose" on the streaks card. It lists every routine with its
 * current streak; tick up to three that matter most. "Back to top 3" clears the choice, so the card goes
 * back to showing the three longest streaks by itself. Closes with Done, Escape or a click outside.
 */
export default function StreakPicker({ routines, onSave, onClose }: {
  routines: RoutineRow[];
  onSave: (routineIds: number[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<number[]>(routines.filter((r) => r.streakPick).map((r) => r.id));
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [onClose]);

  const full = picked.length >= MAX_STREAK_PICKS;
  const flip = (id: number) => setPicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  // Keep the page's order, so the list reads like the grid
  const save = () => onSave(routines.filter((r) => picked.includes(r.id)).map((r) => r.id));

  return (
    <div ref={box} className="streak-picker" role="dialog" aria-label="Choose streaks to show">
      <b>Choose up to {MAX_STREAK_PICKS} Streaks to Show</b>
      <p className="muted small">Pick the routines that matter most to you. {picked.length} of {MAX_STREAK_PICKS} picked.</p>
      <div className="streak-picker-list">
        {routines.map((r) => {
          const on = picked.includes(r.id);
          return (
            <label key={r.id} className={!on && full ? 'is-full' : ''}
              title={!on && full ? `Up to ${MAX_STREAK_PICKS}: untick one first` : `${r.name}: ${r.streak} days in a row`}>
              <input type="checkbox" checked={on} disabled={!on && full} onChange={() => flip(r.id)} />
              <span className="streak-picker-name">{r.name}</span>
              <span className={`streak ${r.streak === 0 ? 'zero' : ''}`}>🔥 {r.streak}</span>
            </label>
          );
        })}
      </div>
      <div className="streak-picker-foot">
        <button type="button" className="link-button" onClick={() => onSave([])}
          title="Clear the choice: the card shows the three longest streaks by itself">Back to Top 3 (Automatic)</button>
        <button type="button" className="primary" onClick={save}>Done</button>
      </div>
    </div>
  );
}
