import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, addMonths, api, formatMonthLong, todayIso, weekName, type MonthCalendar, type Task } from '../../../api';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHOWN = 3;
const ICON: Record<string, string> = { DONE: '✓', IN_PROGRESS: '◐', OPEN: '○' };

/**
 * "Month at a Glance": the whole month as a calendar, one row per week, with each day's tasks.
 * Read only: click a day to open it on the Today page.
 */
export default function MonthGlance({ month: start, onClose }: { month: string; onClose: () => void }) {
  const [month, setMonth] = useState(start);
  const [view, setView] = useState<MonthCalendar | null>(null);
  const navigate = useNavigate();
  const today = todayIso();

  useEffect(() => {
    setView(null);
    api.monthCalendar(month).then(setView).catch(() => undefined);
  }, [month]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const onDay = (day: string) => (view?.tasks ?? []).filter((t) => t.plannedDate === day);
  const noDay = (week: string) => (view?.tasks ?? []).filter((t) => t.plannedWeek === week && !t.plannedDate);
  const open = (day: string) => {
    onClose();
    navigate(day === today ? '/today' : `/today?date=${day}`);
  };
  const row = (t: Task) => (
    <li key={t.id} className={`glance-task glance-${t.status.toLowerCase().replace('_', '-')}`} title={t.title}>
      <span aria-hidden>{ICON[t.status] ?? '○'}</span> {t.title}
    </li>
  );

  return (
    <div className="overlay glance-overlay" onMouseDown={onClose}>
      <div className="dialog glance" role="dialog" aria-label={`${formatMonthLong(month)} at a Glance`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="glance-head">
          <h2>{formatMonthLong(month)} at a Glance</h2>
          <span className="year-switch">
            <button type="button" onClick={() => setMonth(addMonths(month, -1))} title="Previous month" aria-label="Previous month">‹</button>
            <button type="button" onClick={() => setMonth(addMonths(month, 1))} title="Next month" aria-label="Next month">›</button>
            <button type="button" onClick={onClose} title="Close (Esc)" aria-label="Close">✕</button>
          </span>
        </div>
        <div className="glance-legend muted small">
          <span className="glance-done">✓ Done</span><span className="glance-in-progress">◐ In Progress</span><span className="glance-open">○ To Do</span>
          <span>Click a day to open it on the Today page.</span>
        </div>
        {!view ? <p className="muted">Loading…</p> : (
          <div className="glance-grid">
            <div />
            {DAYS.map((d) => <div key={d} className="glance-dayname">{d}</div>)}
            {view.weeks.map((w) => {
              const loose = noDay(w.week);
              return [
                <div key={w.week} className="glance-week">
                  <b>{weekName(w.week).split(' ')[0]}</b>
                  <span className="muted small">#W{Number(w.week.slice(6))}</span>
                  {loose.length > 0 && <span className="chip-amber" title={loose.map((t) => t.title).join(', ')}>{loose.length} no day</span>}
                </div>,
                ...DAYS.map((_, i) => {
                  const day = addDays(w.start, i);
                  const list = onDay(day);
                  const done = list.filter((t) => t.status === 'DONE').length;
                  const other = day.slice(0, 7) !== month;
                  return (
                    <button key={day} type="button" className={`glance-day ${day === today ? 'is-today' : ''} ${other ? 'other-month' : ''}`}
                      onClick={() => open(day)} title={`Open ${day} on the Today page`}>
                      <span className="glance-date">
                        <b>{Number(day.slice(8))}</b>
                        {day === today && <span className="badge">Today</span>}
                        {list.length > 0 && <span className="muted small">{done}/{list.length}</span>}
                      </span>
                      <ul>{list.slice(0, SHOWN).map(row)}</ul>
                      {list.length > SHOWN && <span className="muted small">+{list.length - SHOWN} more</span>}
                    </button>
                  );
                }),
              ];
            })}
          </div>
        )}
      </div>
    </div>
  );
}
