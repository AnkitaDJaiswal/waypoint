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

  const empty = (text: string) => (
    <div className="panel accent-green">
      <h2>Routines</h2>
      <p className="empty">{text}</p>
      <p className="muted small"><Link to={`/routines?month=${month}`}>Plan This Month's Routines</Link></p>
    </div>
  );
  if (!view) return empty('Loading…');
  if (date > view.today) return empty('Routines can be ticked once this day has started.');
  const active = view.routines.filter((r) => r.addedOn <= date);
  if (active.length === 0) return empty('No routines for this month yet.');

  const toggle = (id: number, done: boolean) => {
    setView((v) => v && { ...v, routines: v.routines.map((r) => (r.id === id ? { ...r, checks: done ? [...r.checks, date] : r.checks.filter((d) => d !== date) } : r)) });
    routinesApi.check(id, date, done)
      .catch(() => undefined)
      .then(() => routinesApi.month(month).then(setView)); // refresh, so streaks update
  };
  const done = active.filter((r) => r.checks.includes(date)).length;
  // Streaks count up to today, so they show on today's page only
  const streakOf = (r: RoutineMonth['routines'][number]) => (date === view.today ? r.streak : 0);
  // Two columns side by side: the first half of the list on the left, the rest on the right
  const half = Math.ceil(active.length / 2);
  const columns = [active.slice(0, half), active.slice(half)].filter((c) => c.length > 0);

  return (
    <div className="panel accent-green">
      <h2>Routines <span className="muted small">{done} of {active.length}</span></h2>
      <div className="routine-columns">
        {columns.map((col, i) => (
          <div key={i} className="routine-column">
            {col.map((r) => (
              <label key={r.id} className="task-row">
                <input type="checkbox" checked={r.checks.includes(date)} onChange={(e) => toggle(r.id, e.target.checked)} />
                <span className={`task-title ${r.checks.includes(date) ? 'muted' : ''}`}>{r.name}</span>
                {streakOf(r) >= 2 && <span className="streak" title={`${streakOf(r)} days in a row`}>🔥 {streakOf(r)}</span>}
              </label>
            ))}
          </div>
        ))}
      </div>
      <p className="muted small"><Link to={`/routines?month=${month}`}>See the Whole Month</Link></p>
    </div>
  );
}
