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
    <div className="panel accent-blue">
      <h2>Daily Routines</h2>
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
  const percent = Math.round((done * 100) / active.length);
  const R = 28;
  const around = 2 * Math.PI * R;

  return (
    <div className="panel accent-blue today-routines">
      <h2 className="card-title">Daily Routines <span className="card-count">{done} of {active.length} done{date === view.today ? ' today' : ''}</span></h2>
      <div className="routine-ring-row">
        <svg className="routine-ring" width="70" height="70" viewBox="0 0 70 70" role="img" aria-label={`${percent}% of routines done`}>
          <circle cx="35" cy="35" r={R} className="ring-track" />
          <circle cx="35" cy="35" r={R} className="ring-fill" strokeDasharray={around} strokeDashoffset={around * (1 - done / active.length)} transform="rotate(-90 35 35)" />
          <text x="35" y="40" textAnchor="middle">{percent}%</text>
        </svg>
      </div>
      <div className="routine-list">
        {active.map((r) => (
          <label key={r.id} className="task-row">
            <input type="checkbox" checked={r.checks.includes(date)} onChange={(e) => toggle(r.id, e.target.checked)} />
            <span className={`task-title ${r.checks.includes(date) ? 'muted' : ''}`}>{r.name}</span>
            {streakOf(r) >= 2 && <span className="streak" title={`${streakOf(r)} days in a row`}>🔥 {streakOf(r)}</span>}
          </label>
        ))}
      </div>
      <p className="muted small"><Link to={`/routines?month=${month}`}>See the Whole Month</Link></p>
    </div>
  );
}
