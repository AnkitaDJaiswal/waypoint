import { useRef } from 'react';
import { formatDate, weekdayShort } from '../../api';

/** Shows the date between the day arrows. Clicking it opens a calendar to jump straight to any date. */
export default function DateJump({ date, onPick }: { date: string; onPick: (date: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = input.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };
  return (
    <span className="date-jump">
      <button type="button" onClick={open} title="Open the calendar and go to a date" aria-label="Go to a date">
        <span aria-hidden>📅</span> {weekdayShort(date)} {formatDate(date)}
      </button>
      <input
        ref={input}
        type="date"
        value={date}
        tabIndex={-1}
        aria-hidden
        onChange={(e) => e.target.value && onPick(e.target.value)}
      />
    </span>
  );
}
