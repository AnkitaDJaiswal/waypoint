import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addMonths, formatMonthLong, myHealthApi, todayIso, type HealthGoalsTab as GoalsData, type HealthMonthPage, type HealthPixels,
} from '../../../api';
import MonthPicker from '../../../components/MonthPicker';
import HealthGoalsTab from './HealthGoalsTab';
import PixelsTab from './PixelsTab';
import ReviewStory from './ReviewStory';
import ThisMonthTab from './ThisMonthTab';

type TabName = 'month' | 'goals' | 'pixels';
const TABS: { id: TabName; label: (year: number) => string }[] = [
  { id: 'month', label: () => 'This Month' },
  { id: 'goals', label: (y) => `${y} Health Goals` },
  { id: 'pixels', label: () => 'Year in Pixels' },
];

/**
 * In plain words: the My Health page, one home for health. Three tabs:
 * This Month (habits, monthly check-in, Coming Up, charts), Health Goals (read only) and Year in Pixels (read only).
 * Spec: docs/specs/2026-12-my-health-page.md. The address keeps the tab and month (?tab=goals&month=2027-02).
 */
export default function MyHealthPage() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? todayIso().slice(0, 7);
  const tab = (params.get('tab') as TabName) ?? 'month';
  const year = Number(month.slice(0, 4));
  const [page, setPage] = useState<HealthMonthPage | null>(null);
  const [goals, setGoals] = useState<GoalsData | null>(null);
  const [pixels, setPixels] = useState<HealthPixels | null>(null);
  const [review, setReview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (tab === 'month') setPage(await myHealthApi.month(month));
      if (tab === 'goals') setGoals(await myHealthApi.goals(year));
      if (tab === 'pixels') setPixels(await myHealthApi.pixels(year));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [tab, month, year]);
  useEffect(() => {
    load();
  }, [load]);

  const set = (next: { tab?: TabName; month?: string }) => {
    const t = next.tab ?? tab;
    const m = next.month ?? month;
    const p: Record<string, string> = {};
    if (t !== 'month') p.tab = t;
    if (m !== todayIso().slice(0, 7)) p.month = m;
    setParams(p);
  };

  return (
    <section className="wide my-health">
      <header className="page-head">
        <div>
          <h1 className="month-title">Health for {tab === 'month' ? formatMonthLong(month) : year}</h1>
          <p className="muted small">My Health · daily ticks and numbers come from Today and Daily Routines</p>
        </div>
        <div className="year-switch" role="group" aria-label="Month">
          <button onClick={() => set({ month: addMonths(month, tab === 'month' ? -1 : -12) })} title={tab === 'month' ? 'Previous month' : 'Previous year'} aria-label="Previous">‹</button>
          <MonthPicker month={month} onPick={(m) => set({ month: m })} />
          <button onClick={() => set({ month: addMonths(month, tab === 'month' ? 1 : 12) })} title={tab === 'month' ? 'Next month' : 'Next year'} aria-label="Next">›</button>
        </div>
      </header>

      <div className="mh-tabs" role="tablist" aria-label="My Health">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => set({ tab: t.id })}>
            {t.label(year)}
          </button>
        ))}
      </div>

      {error && <div className="card error">{error}</div>}
      {tab === 'month' && (page && page.month === month
        ? <ThisMonthTab page={page} onChanged={load} onPlayReview={setReview} />
        : !error && <p className="muted">Loading…</p>)}
      {tab === 'goals' && (goals && goals.year === year ? <HealthGoalsTab tab={goals} onChanged={load} /> : !error && <p className="muted">Loading…</p>)}
      {tab === 'pixels' && (pixels && pixels.year === year ? <PixelsTab data={pixels} /> : !error && <p className="muted">Loading…</p>)}

      {review && <ReviewStory month={review} onClose={() => setReview(null)} onSaved={load} />}
    </section>
  );
}
