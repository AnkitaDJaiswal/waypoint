import { useCallback, useEffect, useRef, useState } from 'react';
import { addMonths, dayCount, formatMonthLong, restsOn, routinesApi, todayIso, weekdayShort, type RoutineMonth, type RoutineRow } from '../../api';
import ProgressRing from '../../components/ProgressRing';
import { toast } from '../../components/Toast';
import type { PhoneServer } from '../engine/phoneServer';
import RoutineSheet from './RoutineSheet';

/**
 * In plain words: Daily Routines on the iPhone. One day's list to tick with the thumb, a strip of the month's days
 * to catch up on, and the day's ring. It shows the same numbers as the Mac's page; every count comes from the
 * phone's rules, never from this screen.
 */
export default function RoutinesScreen({ server, status, onUndo, onSync }: {
  server: PhoneServer;
  status: ReturnType<PhoneServer['status']>;
  onUndo: () => void;
  onSync: () => void;
}) {
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [day, setDay] = useState(today);
  const [view, setView] = useState<RoutineMonth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [showResting, setShowResting] = useState(false);

  const load = useCallback(() => routinesApi.month(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => { load(); }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  const go = (to: string) => {
    setMonth(to);
    // Opens on today, on a past month's last day, or on a coming month's first day
    setDay(to === thisMonth ? today : to < thisMonth ? lastDayOf(to) : `${to}-01`);
  };

  const undo = () => server.undo().then(() => { toast('Last change undone'); onUndo(); }).catch((e: Error) => setError(e.message));
  const ready = view && view.month === month ? view : null;
  const score = ready && dayCount(ready, day);
  const percent = score && score.counted ? Math.round((score.done * 100) / score.counted) : 0;
  const future = day > today;
  const active = ready && score ? ready.routines.filter((r) => !score.restingIds.includes(r.id)) : [];
  const resting = ready && score ? ready.routines.filter((r) => score.restingIds.includes(r.id)) : [];
  const chosen = ready?.routines.find((r) => r.id === open);
  /** The box changes under the finger at once; the counts follow a moment later from the phone's rules. */
  const tick = (r: RoutineRow, done: boolean) => {
    setView((v) => v && { ...v, routines: v.routines.map((x) => (x.id === r.id
      ? { ...x, checks: done ? [...x.checks, day] : x.checks.filter((d) => d !== day) } : x)) });
    run(() => routinesApi.check(r.id, day, done));
  };

  return (
    <>
      <header className="phone-head">
        <div>
          <h1>Daily Routines</h1>
          <span className="muted"><b>{formatMonthLong(month)}</b>{status.sample && <span className="sample-chip">Sample data</span>}</span>
        </div>
        <div className="phone-head-buttons">
          <button type="button" onClick={undo} disabled={!server.canUndo} aria-label="Undo the last change" title="Undo the last change">↶</button>
          <button type="button" onClick={() => go(addMonths(month, -1))} aria-label="Previous month" title="Previous month">‹</button>
          <button type="button" onClick={() => go(addMonths(month, 1))} aria-label="Next month" title="Next month">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}
      {ready && score && remindToSend(status) && (
        <button type="button" className="send-reminder" onClick={onSync}>It has been a while since you sent your changes to the Mac. <b>Send now ›</b></button>
      )}
      {ready && score && ready.routines.length > 0 && (
        <div className="panel accent-blue">
          <div className="day-score">
            <ProgressRing fraction={score.counted ? score.done / score.counted : 0} size={76} label={`${percent}% of routines done`}>
              <text x="38" y="43" textAnchor="middle">{percent}%</text>
            </ProgressRing>
            <div>
              <b>{score.done} of {score.counted} done{day === today ? ' today' : ''}</b>
              <div className="muted small">This month: {ready.done}/{ready.eligible} · {ready.monthRate ?? 0}%</div>
            </div>
          </div>
          <DayStrip view={ready} day={day} onPick={setDay} />
        </div>
      )}

      {ready && score && (
        <div className="panel accent-blue">
          <h2 className="card-title">{day === today ? "Today's List" : `${weekdayShort(day)}, ${Number(day.slice(8))} ${formatMonthLong(month).split(' ')[0]}`}
            {ready.routines.length > 0 && <span className="card-count">{score.done} of {score.counted} done</span>}</h2>
          {ready.routines.length === 0 && (
            <p className="empty">No routines for this month yet. Add the habits you want to keep, like "Read 10 pages".</p>
          )}
          {future && ready.routines.length > 0 && <p className="muted small">You can tick this day once it has started.</p>}
          {active.map((r) => (
            <div key={r.id} className="tick-row">
              <label>
                <span className="task-number">{ready.routines.indexOf(r) + 1}.</span>
                <input type="checkbox" checked={r.checks.includes(day)} disabled={future} onChange={(e) => tick(r, e.target.checked)} />
                <span className="tick-name">{r.name}</span>
                {month === thisMonth && r.streak >= 2 && <span className="streak">🔥 {r.streak}</span>}
              </label>
              <button type="button" className="row-more" aria-label={`Change ${r.name}`} title="Rename, rest days, order, remove" onClick={() => setOpen(r.id)}>⋯</button>
            </div>
          ))}
          {active.length === 0 && resting.length > 0 && <p className="empty">Every routine is resting. Enjoy the break.</p>}
          {resting.length > 0 && (
            <>
              <button type="button" className="link-button resting-line" aria-expanded={showResting} onClick={() => setShowResting((s) => !s)}>
                🌙 {resting.length} resting {showResting ? '▾' : '▸'}
              </button>
              {showResting && resting.map((r) => (
                <div key={r.id} className="tick-row">
                  <label>
                    <input type="checkbox" checked={false} disabled={future} onChange={() => tick(r, true)} />
                    <span className="tick-name muted">{r.name}</span><span className="muted small">rest day</span>
                  </label>
                  <button type="button" className="row-more" aria-label={`Change ${r.name}`} title="Rename, rest days, order, remove" onClick={() => setOpen(r.id)}>⋯</button>
                </div>
              ))}
            </>
          )}
          <form className="add-row" onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) run(async () => { await routinesApi.add(month, name); setName(''); });
          }}>
            <input placeholder="Add a daily routine" value={name} onChange={(e) => setName(e.target.value)} aria-label="New daily routine" enterKeyHint="done" />
            <button type="submit">Add</button>
          </form>
        </div>
      )}
      {ready && chosen && (
        <RoutineSheet key={chosen.id} view={ready} routine={chosen} day={day} rests={restsOn(chosen, day)} run={run} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

/** The month's days in one row to swipe: dark green all done, light green some, grey none; the open day is ringed. */
function DayStrip({ view, day, onPick }: { view: RoutineMonth; day: string; onPick: (day: string) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Shows the open day at the right end the first time, with the days before it to catch up on
    const button = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip.current && button) strip.current.scrollLeft = button.offsetLeft + button.offsetWidth - strip.current.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when another month opens, not on every tap
  }, [view.month]);
  return (
    <div className="day-strip-scroll" ref={strip}>
      {view.dayCounts.map((c) => (
        <button key={c.day} type="button" aria-pressed={c.day === day} onClick={() => onPick(c.day)}
          aria-label={`${weekdayShort(c.day)} ${Number(c.day.slice(8))}: ${c.done} of ${c.counted} done`}
          className={`${c.day > view.today ? 'later' : ''} ${c.done === 0 ? '' : c.done === c.counted ? 'all' : 'some'}`}>
          <span>{c.day === view.today ? 'Today' : weekdayShort(c.day)}</span><b>{Number(c.day.slice(8))}</b>
        </button>
      ))}
    </div>
  );
}

/** Changes waiting, and nothing sent for three days (or ever): then a small line offers to send. */
function remindToSend(status: ReturnType<PhoneServer['status']>): boolean {
  if (status.sample || status.unsent === 0 || !status.lastSent) return false;
  return Date.now() - new Date(status.lastSent).getTime() > 3 * 24 * 60 * 60 * 1000;
}

function lastDayOf(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${new Date(y, m, 0).getDate()}`;
}
