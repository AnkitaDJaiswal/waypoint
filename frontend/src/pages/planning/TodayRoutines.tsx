import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { routinesApi, type RoutineMonth } from '../../api';

/** Today's routines as a short checklist, so morning and evening check-ins stay on one page. */
export default function TodayRoutines({ date }: { date: string }) {
  const [view, setView] = useState<RoutineMonth | null>(null);
  const month = date.slice(0, 7);

  useEffect(() => {
    routinesApi.month(month).then(setView).catch(() => undefined);
  }, [month]);

  if (!view || date > view.today) return null;
  const active = view.routines.filter((r) => r.addedOn <= date);
  if (active.length === 0) return null;

  const toggle = (id: number, done: boolean) => {
    setView((v) => v && { ...v, routines: v.routines.map((r) => (r.id === id ? { ...r, checks: done ? [...r.checks, date] : r.checks.filter((d) => d !== date) } : r)) });
    routinesApi.check(id, date, done).catch(() => routinesApi.month(month).then(setView));
  };
  const done = active.filter((r) => r.checks.includes(date)).length;

  return (
    <div className="panel accent-green">
      <h2>Routines <span className="muted small">{done} of {active.length}</span></h2>
      {active.map((r) => (
        <label key={r.id} className="task-row">
          <input type="checkbox" checked={r.checks.includes(date)} onChange={(e) => toggle(r.id, e.target.checked)} />
          <span className={`task-title ${r.checks.includes(date) ? 'muted' : ''}`}>{r.name}</span>
        </label>
      ))}
      <p className="muted small"><Link to={`/routines?month=${month}`}>See the whole month</Link></p>
    </div>
  );
}
