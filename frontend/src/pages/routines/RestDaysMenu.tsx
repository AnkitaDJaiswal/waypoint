import { useEffect, useRef, useState } from 'react';
import type { Weekday } from '../../api';
import { isTouch } from '../../hooks/useTouchGrid';

const WEEK: { day: Weekday; short: string }[] = [
  { day: 'MONDAY', short: 'Mon' }, { day: 'TUESDAY', short: 'Tue' }, { day: 'WEDNESDAY', short: 'Wed' },
  { day: 'THURSDAY', short: 'Thu' }, { day: 'FRIDAY', short: 'Fri' }, { day: 'SATURDAY', short: 'Sat' },
  { day: 'SUNDAY', short: 'Sun' },
];

/**
 * In plain words: the small window for a routine's weekly rest days. Pick the weekdays the routine doesn't
 * apply (for example Sat and Sun for a work routine); those boxes turn dark and stop counting. It opens next
 * to the ⬛ button that was clicked, and closes with Cancel, Escape or a click outside.
 */
export default function RestDaysMenu({ name, chosen, anchor, onSave, onClose }: {
  name: string;
  chosen: Weekday[];
  anchor: DOMRect;
  onSave: (weekdays: Weekday[]) => void;
  onClose: () => void;
}) {
  const [days, setDays] = useState<Weekday[]>(chosen);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [onClose]);

  const flip = (d: Weekday) => setDays((all) => (all.includes(d) ? all.filter((x) => x !== d) : [...all, d]));

  return (
    <div ref={box} className="rest-menu" role="dialog" aria-label={`Rest days for ${name}`}
      style={{ top: Math.min(anchor.bottom + 6, window.innerHeight - 260), left: Math.max(12, anchor.left - 40) }}>
      <b>Rest Days for "{name}"</b>
      <p className="muted small">Pick the weekdays this routine doesn't apply. Those boxes turn dark and are not counted.</p>
      <div className="rest-weekdays" role="group" aria-label="Weekdays">
        {WEEK.map(({ day, short }) => (
          <button key={day} type="button" className={days.includes(day) ? 'on' : ''} aria-pressed={days.includes(day)} onClick={() => flip(day)}>
            {short}
          </button>
        ))}
      </div>
      <p className="muted small">
        Single days (like a holiday): {isTouch ? 'press and hold that box in the grid. Press and hold again' : 'right-click that box in the grid. Right-click again'} to bring it back.
      </p>
      <div className="actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" onClick={() => onSave(days)}>Save</button>
      </div>
    </div>
  );
}
