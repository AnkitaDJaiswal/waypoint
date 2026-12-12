import { useEffect, useRef, useState } from 'react';
import { formatDate, formatMonth, todayIso, weekdayShort } from '../../../api';

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * ‹ 📅 › for months, the same controls as Today's date picker. The 📅 button shows today's date in the
 * current month (or just the month in any other), and opens a small calendar of twelve months.
 */
export default function MonthPicker({ month, onPick }: { month: string; onPick: (month: string) => void }) {
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => setYear(Number(month.slice(0, 4))), [month, open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const pick = (m: string) => {
    setOpen(false);
    onPick(m);
  };
  const label = month === thisMonth ? `${weekdayShort(today)} ${formatDate(today)}` : formatMonth(month);

  return (
    <span className="month-picker" ref={box}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title="Open the calendar and go to a month" aria-label="Go to a month">
        <span aria-hidden>📅</span> {label}
      </button>
      {open && (
        <div className="month-picker-pop" role="dialog" aria-label="Pick a month">
          <div className="month-picker-year">
            <button type="button" onClick={() => setYear(year - 1)} title="Previous year" aria-label="Previous year">‹</button>
            <b>{year}</b>
            <button type="button" onClick={() => setYear(year + 1)} title="Next year" aria-label="Next year">›</button>
          </div>
          <div className="month-picker-grid">
            {SHORT.map((name, i) => {
              const m = `${year}-${String(i + 1).padStart(2, '0')}`;
              return (
                <button key={m} type="button" className={`${m === month ? 'on' : ''} ${m === thisMonth ? 'now' : ''}`} onClick={() => pick(m)}>
                  {name}
                </button>
              );
            })}
          </div>
          <button type="button" className="link-button month-picker-today" onClick={() => pick(thisMonth)}>
            Today: <b>{weekdayShort(today)} {formatDate(today)}</b>
          </button>
        </div>
      )}
    </span>
  );
}
