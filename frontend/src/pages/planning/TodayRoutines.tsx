import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dayCount, routinesApi, type RoutineMonth } from '../../api';
import FoldTitle, { useFolded } from '../../components/FoldTitle';
import ProgressRing from '../../components/ProgressRing';

/**
 * In plain words: today's routines as a short checklist, so morning and evening check-ins stay on one page.
 * A routine resting today (for example a work routine on a Sunday) is folded into one quiet line,
 * "🌙 2 resting today ▸". Open it to tick one you did anyway: it then counts as done, like on the grid.
 * The numbers (x of y done) come from the server; this card never counts on its own. The ▾ before the title
 * minimizes the card to that one line.
 */
export default function TodayRoutines({ date }: { date: string }) {
  const [view, setView] = useState<RoutineMonth | null>(null);
  const [showResting, setShowResting] = useState(false);
  const [folded, toggleFold] = useFolded('today-routines');
  const month = date.slice(0, 7);

  useEffect(() => {
    routinesApi.month(month).then(setView).catch(() => undefined);
  }, [month]);

  const empty = (text: string) => (
    <div className="panel accent-blue">
      <FoldTitle title="Daily Routines" folded={folded} onToggle={toggleFold} />
      {!folded && <>
        <p className="empty">{text}</p>
        <p className="muted small"><Link to={`/routines?month=${month}`}>Plan This Month's Daily Routines</Link></p>
      </>}
    </div>
  );
  if (!view) return empty('Loading…');
  if (date > view.today) return empty('Routines can be ticked once this day has started.');
  if (view.routines.length === 0) return empty('No routines for this month yet.');
  const score = dayCount(view, date);
  const active = view.routines.filter((r) => !score.restingIds.includes(r.id));
  const resting = view.routines.filter((r) => score.restingIds.includes(r.id));

  const toggle = (id: number, done: boolean) => {
    setView((v) => v && { ...v, routines: v.routines.map((r) => (r.id === id ? { ...r, checks: done ? [...r.checks, date] : r.checks.filter((d) => d !== date) } : r)) });
    routinesApi.check(id, date, done)
      .catch(() => undefined)
      .then(() => routinesApi.month(month).then(setView)); // refresh, so the score and streaks update
  };
  const { done, counted } = score;
  // Streaks count up to today, so they show on today's page only
  const streakOf = (r: RoutineMonth['routines'][number]) => (date === view.today ? r.streak : 0);
  const percent = counted ? Math.round((done * 100) / counted) : 0;

  return (
    <div className="panel accent-blue today-routines">
      <FoldTitle title="Daily Routines" folded={folded} onToggle={toggleFold}
        count={<span className="card-count">{done} of {counted} done{date === view.today ? ' today' : ''}</span>} />
      {!folded && <>
      <div className="routine-ring-row">
        <ProgressRing fraction={counted ? done / counted : 0} label={`${percent}% of routines done`}>
          <text x="35" y="40" textAnchor="middle">{percent}%</text>
        </ProgressRing>
      </div>
      <div className="routine-list">
        {active.map((r, i) => (
          <label key={r.id} className="task-row">
            <span className="task-number">{i + 1}.</span>
            <input type="checkbox" checked={r.checks.includes(date)} onChange={(e) => toggle(r.id, e.target.checked)} />
            <span className={`task-title ${r.checks.includes(date) ? 'muted' : ''}`}>{r.name}</span>
            {streakOf(r) >= 2 && <span className="streak" title={`${streakOf(r)} days in a row`}>🔥 {streakOf(r)}</span>}
          </label>
        ))}
        {active.length === 0 && <p className="empty">Every routine is resting today. Enjoy the break.</p>}
      </div>
      {resting.length > 0 && (
        <div className="resting-today">
          <button type="button" className="link-button resting-toggle" aria-expanded={showResting}
            title="Routines with a rest day today. Open to tick one you did anyway: it then counts."
            onClick={() => setShowResting((s) => !s)}>
            🌙 {resting.length} resting today {showResting ? '▾' : '▸'}
          </button>
          {showResting && resting.map((r) => (
            <label key={r.id} className="task-row resting-row" title="Rest day today. Tick it if you did it anyway: it then counts as done.">
              <input type="checkbox" checked={false} onChange={() => toggle(r.id, true)} />
              <span className="task-title muted">{r.name}</span>
              <span className="muted small">rest day</span>
            </label>
          ))}
        </div>
      )}
      <p className="muted small"><Link to={`/routines?month=${month}`}>See the Whole Month</Link></p>
      </>}
    </div>
  );
}
