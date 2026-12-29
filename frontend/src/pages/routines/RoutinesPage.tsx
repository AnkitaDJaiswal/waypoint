import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addMonths, formatMonthLong, routinesApi, todayIso, type RoutineMonth } from '../../api';
import MonthPicker from '../../components/MonthPicker';
import { isTouch } from '../../hooks/useTouchGrid';
import RoutineGrid from './RoutineGrid';
import RoutineSummary from './RoutineSummary';

/**
 * In plain words: the Daily Routines page. One month of routines as a tick grid: a box per routine per day,
 * dark boxes for rest days (days a routine doesn't apply), and four small cards on top that answer "how am I
 * doing?": today's ticks, this month's score, the change since last month and the best streaks.
 *
 * <p>Most ticking happens on the Today page; this page is for catching up every few days and for looking
 * back at the whole month. The iPhone app shows this same page, laid out for its screen (src/phone/phone.css). Spec: docs/specs/2026-12-daily-routines.md.
 */
export default function RoutinesPage() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? todayIso().slice(0, 7);
  const [view, setView] = useState<RoutineMonth | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => routinesApi.month(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => {
    load();
  }, [load]);

  /** Runs a change, shows the new month when the server sends it back, and reloads after an error. */
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      const result = await action();
      if (result && typeof result === 'object' && 'routines' in result) setView(result as RoutineMonth);
      else await load();
    } catch (e) {
      setError((e as Error).message);
      await load();
    }
  };

  const go = (m: string) => setParams(m === todayIso().slice(0, 7) ? {} : { month: m });

  return (
    <section className="wide routines-page">
      <header className="page-head">
        <h1 className="month-title">Daily Routines for {formatMonthLong(month)}</h1>
        <div className="year-switch" role="group" aria-label="Month">
          <button onClick={() => go(addMonths(month, -1))} title="Previous month" aria-label="Previous month">‹</button>
          <MonthPicker month={month} onPick={go} />
          <button onClick={() => go(addMonths(month, 1))} title="Next month" aria-label="Next month">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}
      {!view ? (
        !error && <p className="muted">Loading…</p>
      ) : (
        <>
          <RoutineSummary view={view} onChooseStreaks={(ids) => run(() => routinesApi.chooseStreaks(month, ids))} />

          <div className="panel accent-blue routines-card">
            <h2 className="card-title">
              Daily Routines
              <span className="card-count">
                {view.routines.length === 0 ? '0 routines' : `${view.done}/${view.eligible} done · ${view.monthRate ?? 0}%`}
              </span>
            </h2>

            {view.routines.length === 0 ? (
              <div className="routines-empty">
                <div className="routines-empty-icon" aria-hidden>🌱</div>
                <b>No daily routines for {formatMonthLong(month)} yet.</b>
                <p className="muted">Add the habits you want to keep, like "Walk 8,000 steps" or "Read 10 pages". Next month starts with the same list.</p>
              </div>
            ) : (
              <RoutineGrid view={view} run={run} />
            )}

            <form
              className="add-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                run(async () => {
                  const v = await routinesApi.add(month, name);
                  setName('');
                  return v;
                });
              }}
            >
              <input placeholder="Add a daily routine" value={name} onChange={(e) => setName(e.target.value)} aria-label="New daily routine" />
              <button type="submit">Add</button>
            </form>
            {view.routines.length > 0 && (
              <p className="muted small">
                <span className="rest-legend" aria-hidden>■</span> Dark boxes are rest days and are not counted: {isTouch
                  ? "press and hold a box to make it a rest day, or tap a routine's name and use its ⬛ for weekly rest days. Did it on a rest day anyway? Tap"
                  : "right-click a box to make it a rest day, or use a routine's ⬛ for weekly rest days. Did it on a rest day anyway? Click"} the dark box to tick it, and it counts. Next month starts with this list and the same weekly rest days.
                Changes here only affect {formatMonthLong(month)}; past ticks are always kept.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
