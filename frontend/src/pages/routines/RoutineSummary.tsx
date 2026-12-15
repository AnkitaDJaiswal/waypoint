import { addMonths, countsOn, formatMonthLong, type RoutineMonth } from '../../api';
import { useState } from 'react';
import ProgressRing from '../../components/ProgressRing';
import StreakPicker from './StreakPicker';

/** "December 2026" → "December". */
const monthName = (ym: string) => formatMonthLong(ym).split(' ')[0];

/**
 * In plain words: the four small cards at the top of the Daily Routines page. They answer, at a glance:
 * how many did I tick today, how is the month going, am I better than last month, and which streaks are
 * the longest right now. Every number leaves rest days out.
 */
export default function RoutineSummary({ view, onChooseStreaks }: { view: RoutineMonth; onChooseStreaks: (routineIds: number[]) => void }) {
  const thisMonth = view.today.slice(0, 7);
  const isCurrent = view.month === thisMonth;
  const isPast = view.month < thisMonth;
  const empty = view.routines.length === 0;
  const before = monthName(addMonths(view.month, -1));

  return (
    <div className="routine-summary">
      <div className="panel accent-blue">
        <h3>{isPast ? 'Final Result' : "Today's Ticks"}</h3>
        {empty ? <p className="muted small">Ticks show here once you add routines.</p>
          : isCurrent ? <TodayTicks view={view} />
          : isPast ? <p className="summary-big">{view.done}/{view.eligible} done · <span className="teal">{view.monthRate ?? 0}%</span></p>
          : <p className="muted small">This month hasn't started yet.</p>}
      </div>

      <div className="panel accent-blue">
        <h3>This Month</h3>
        {empty ? <p className="muted small">Nothing to count yet.</p> : (
          <>
            <p className="summary-big">{view.done}/{view.eligible} done · <span className="teal">{view.monthRate ?? 0}%</span></p>
            <span className="mini-bar wide" aria-hidden><i style={{ width: `${view.monthRate ?? 0}%` }} /></span>
            {isCurrent && view.rate !== null && <p className="muted small">{view.rate}% of the days so far</p>}
          </>
        )}
      </div>

      <div className="panel accent-blue">
        <h3>Vs {before}</h3>
        <Comparison view={view} before={before} isCurrent={isCurrent} />
      </div>

      <StreaksCard view={view} isCurrent={isCurrent} onChoose={onChooseStreaks} />
    </div>
  );
}

/** A green ring with "7 of 31 done today"; routines resting today are left out and counted on their own. */
function TodayTicks({ view }: { view: RoutineMonth }) {
  const active = view.routines.filter((r) => countsOn(r, view.today));
  const resting = view.routines.length - active.length;
  const done = active.filter((r) => r.checks.includes(view.today)).length;
  const percent = active.length ? Math.round((done * 100) / active.length) : 0;
  return (
    <div className="summary-ring">
      <ProgressRing fraction={active.length ? done / active.length : 0} size={64} label={`${percent}% of today's routines done`}>
        <text x="32" y="37" textAnchor="middle" style={{ fontSize: 13 }}>{percent}%</text>
      </ProgressRing>
      <div>
        <p className="summary-big">{done} of {active.length}</p>
        <p className="muted small">done today{resting > 0 && ` · ${resting} resting`}</p>
      </div>
    </div>
  );
}

/** "▲ 6% better" in green, "▼ 3% lower" in grey (missed days stay quiet), or "Same as November". */
function Comparison({ view, before, isCurrent }: { view: RoutineMonth; before: string; isCurrent: boolean }) {
  // The current month is compared by "so far", because its future days can't be ticked yet.
  const now = isCurrent ? view.rate : view.monthRate;
  if (view.previousRate === null || now === null) {
    return <p className="muted small">Shows once {before} and this month both have ticks.</p>;
  }
  const diff = now - view.previousRate;
  return (
    <>
      <p className={`summary-big ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>
        {diff > 0 ? `▲ ${diff}% better` : diff < 0 ? `▼ ${-diff}% lower` : `Same as ${before}`}
      </p>
      <p className="muted small">
        {before} ended at {view.previousRate}%. {monthName(view.month)} {isCurrent ? 'so far' : 'ended at'}: {now}%
      </p>
    </>
  );
}

/**
 * The streaks card. With routines chosen (✎ Choose) it is "My Streaks" and shows those, even at 🔥 0.
 * With none chosen it is "Best Streaks Now": the three longest streaks still running.
 * Streaks count up to today, so only the current month shows them.
 */
function StreaksCard({ view, isCurrent, onChoose }: { view: RoutineMonth; isCurrent: boolean; onChoose: (ids: number[]) => void }) {
  const [picking, setPicking] = useState(false);
  const picks = view.routines.filter((r) => r.streakPick);
  const mine = picks.length > 0;
  const shown = mine ? picks : view.routines.filter((r) => r.streak >= 2).sort((a, b) => b.streak - a.streak).slice(0, 3);

  return (
    <div className="panel accent-blue streaks-card">
      <h3>{mine ? 'My Streaks' : 'Best Streaks Now'}</h3>
      {view.routines.length > 0 && (
        <button type="button" className="link-button streaks-choose" onClick={() => setPicking(true)}
          title="Choose which routines show here (up to 3)">✎ Choose</button>
      )}
      {!isCurrent ? <p className="muted small">Streaks show on the current month.</p>
        : shown.length === 0 ? <p className="muted small">Tick a routine two days in a row to start a streak.</p>
        : (
          <ul className="best-streaks">
            {shown.map((r) => (
              <li key={r.id} title={`${r.name}: ${r.streak} days in a row`}>
                <span className={`streak ${r.streak === 0 ? 'zero' : ''}`}>🔥 {r.streak}</span> {r.name}
                {r.streak === 0 && <span className="muted small"> · start today</span>}
              </li>
            ))}
          </ul>
        )}
      {picking && (
        <StreakPicker routines={view.routines} onClose={() => setPicking(false)}
          onSave={(ids) => { setPicking(false); onChoose(ids); }} />
      )}
    </div>
  );
}
