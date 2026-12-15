import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, formatMonthLong, insightsApi, routinesApi, todayIso, type PeriodStats, type RoutineMonth } from '../../api';

/**
 * In plain words: the Dashboard's month-by-month look at daily routines. Two cards:
 *
 * - "Daily Routines Month by Month": one teal bar per month for the last 6 months, each with its count and %
 *   ("313/460 · 68%"). The current month is still running, so it shows "so far".
 * - "Each Routine: This Month vs Last Month": every routine with last month's % and this month's %, and a
 *   small ▲ / ▼ so it is easy to see which habits improved.
 *
 * Rest days are never counted (the Routines module does the counting for both cards).
 */
export function RoutineMonthBars() {
  const [months, setMonths] = useState<PeriodStats[] | null>(null);
  useEffect(() => {
    insightsApi.trends('month', 6).then((t) => setMonths(t.periods)).catch(() => setMonths([]));
  }, []);
  const tracked = (months ?? []).filter((m) => m.routinePossible > 0);

  return (
    <div className="panel chart">
      <h2>Daily Routines Month by Month</h2>
      {months && tracked.length === 0 ? (
        <p className="empty">No routines tracked yet. Add some on the <Link to="/routines">Daily Routines</Link> page.</p>
      ) : (
        <ul className="month-bars">
          {(months ?? []).map((m) => (
            <li key={m.label} className={m.current ? 'current' : ''}>
              <span className="month-bar-label">{m.label}</span>
              <span className="month-bar" aria-hidden><i style={{ width: `${m.routineRate ?? 0}%` }} /></span>
              <span className="month-bar-count">
                {m.routinePossible === 0 ? '–' : <><b>{m.routineDone}/{m.routinePossible}</b> · {m.routineRate}%{m.current && ' so far'}</>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">Ticks out of the days that counted. Rest days are left out.</p>
    </div>
  );
}

/** Every routine this month (so far) next to its final % last month. */
export function RoutineCompare() {
  const [current, setCurrent] = useState<RoutineMonth | null>(null);
  const thisMonth = todayIso().slice(0, 7);
  useEffect(() => {
    routinesApi.month(thisMonth).then(setCurrent).catch(() => setCurrent(null));
  }, [thisMonth]);
  const lastName = formatMonthLong(addMonths(thisMonth, -1)).split(' ')[0];

  return (
    <div className="panel">
      <h2 className="card-title">
        Each Routine: This Month vs {lastName}
        {current && current.routines.length > 0 && <span className="card-count">so far</span>}
      </h2>
      {!current || current.routines.length === 0 ? (
        <p className="empty">No routines this month yet.</p>
      ) : (
        <ul className="routine-compare">
          {current.routines.map((r, i) => {
            const diff = r.rate !== null && r.previousRate !== null ? r.rate - r.previousRate : null;
              return (
              <li key={r.id}>
                <span className="routine-number">{i + 1}.</span>
                <span className="compare-name" title={r.name}>{r.name}</span>
                <span className="muted">{r.previousRate === null ? 'new' : `${r.previousRate}%`}</span>
                <span className="compare-arrow">→</span>
                <b>{r.rate === null ? '–' : `${r.rate}%`}</b>
                <span className={`compare-diff ${diff !== null && diff > 0 ? 'up' : ''}`}>
                  {diff === null || diff === 0 ? '' : diff > 0 ? `▲ ${diff}` : `▼ ${-diff}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
