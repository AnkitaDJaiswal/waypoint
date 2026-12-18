import { useState } from 'react';
import { addDays, formatDate, myHealthApi, routinesApi, type Habit } from '../../../api';
import { toast } from '../../../components/Toast';
import { placeAt, useSortable } from '../../../hooks/useSortable';
import { confetti } from './fx';
import { HabitsWindow } from './HealthWindows';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** "Daily", "3× a week", "Once a month". */
export const howOften = (h: Pick<Habit, 'per' | 'times'>) =>
  h.per === 'DAY' ? 'Daily' : `${h.times === 1 ? 'Once' : `${h.times}×`} a ${h.per === 'WEEK' ? 'week' : 'month'}`;

/**
 * In plain words: the Habits card of My Health. Ticks come from Today and Daily Routines (they can be fixed here too).
 *
 * - **Week** view: Mon–Sun dots for one week, ‹ › to look at the other weeks of the month, ↩ This Week to come back.
 * - **Month** view: one column per week ("2/3"), green when the week's target was met.
 * - Both end with a thin line, then the month total and the 🔥 streak.
 * - Drag a row by its number to change the order; Today and Daily Routines use the same order.
 */
export default function HabitsCard({ month, today, habits, onChanged }: {
  month: string; today: string; habits: Habit[]; onChanged: () => Promise<unknown>;
}) {
  const [view, setView] = useState<'WEEK' | 'MONTH'>('WEEK');
  const weeks = habits[0]?.weeks.length ?? 0;
  const from = habits[0]?.from ?? today;
  const thisWeek = Math.max(0, Math.min(weeks - 1, Math.floor(daysBetween(from, today) / 7)));
  const [week, setWeek] = useState<number | null>(null);
  const shown = week ?? thisWeek;
  const [choosing, setChoosing] = useState(false);
  const [popped, setPopped] = useState<string | null>(null);
  const ids = habits.map((h) => h.routineId);
  const sort = useSortable<'habits'>((id, _l, index) => {
    myHealthApi.orderHabits(month, placeAt(ids, id, index)).then(onChanged).catch((e: Error) => toast(e.message));
  });

  const tick = async (h: Habit, dayIndex: number) => {
    const state = h.days[dayIndex];
    if (state === 'FUTURE') return;
    const day = addDays(h.from, dayIndex);
    const done = state !== 'DONE';
    const w = h.weeks[Math.floor(dayIndex / 7)];
    setPopped(`${h.routineId}-${dayIndex}`);
    try {
      await routinesApi.check(h.routineId, day, done);
      await onChanged();
      if (done && w && w.target > 0 && !w.met && w.done + 1 >= w.target) {
        confetti();
        toast(`🎉 ${h.name}: this week's target met!`);
      }
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const weekLabel = habits.length > 0 ? `Week ${shown + 1} · ${formatDate(addDays(from, shown * 7)).replace(/ \d{4}$/, '')}` : '';
  const doneTotal = habits.reduce((s, h) => s + h.monthDone, 0);
  const targetTotal = habits.reduce((s, h) => s + h.monthTarget, 0);

  return (
    <div className="panel accent-green mh-habits">
      <div className="panel-head">
        <h2 className="card-title">Habits</h2>
        <div className="mh-habits-tools">
          <div className="mh-switch" role="tablist" aria-label="Habits view">
            {(['WEEK', 'MONTH'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
                {v === 'WEEK' ? 'Week' : 'Month'}
              </button>
            ))}
          </div>
          {view === 'WEEK' && habits.length > 0 && (
            <span className="mh-week-nav">
              <button onClick={() => setWeek(Math.max(0, shown - 1))} disabled={shown === 0} title="Previous week" aria-label="Previous week">‹</button>
              <span className="mh-week-badge">{weekLabel}</span>
              <button onClick={() => setWeek(Math.min(weeks - 1, shown + 1))} disabled={shown === weeks - 1} title="Next week" aria-label="Next week">›</button>
              {shown !== thisWeek && <button className="link-button" onClick={() => setWeek(null)} title="Back to this week">↩ This Week</button>}
            </span>
          )}
          <span className="card-count" title="Ticks this month, of the whole month's target">{doneTotal} of {targetTotal} this month</span>
          <button className="icon-button" onClick={() => setChoosing(true)} title="Choose which routines are health habits, and how often" aria-label="Choose habits">✎</button>
        </div>
      </div>

      {habits.length === 0 ? (
        <div className="mh-empty">
          <p className="muted">No health habits yet. Pick routines from your Daily Routines, like "Walk" or "Strength workout", and say how often (daily, 3× a week…).</p>
          <button className="primary" onClick={() => setChoosing(true)}>Choose Habits</button>
        </div>
      ) : (
        <div className="mh-habit-list" {...sort.area('habits', habits.length)}>
          <div className="mh-habit-row mh-habit-head" aria-hidden>
            <span /><span />
            {view === 'WEEK'
              ? <span className="mh-dots">{WEEKDAYS.map((d, i) => <span key={i} className="mh-dot-label">{d}</span>)}</span>
              : <span className="mh-dots">{habits[0].weeks.map((_, i) => <span key={i} className="mh-week-label">W{i + 1}</span>)}</span>}
            <span>{view === 'WEEK' ? 'Week' : ''}</span>
            <span className="mh-sep" />
            <span>Month</span>
            <span>Streak</span>
          </div>
          {habits.map((h, i) => {
            const w = h.weeks[shown];
            return (
              <div key={h.routineId} draggable {...sort.item(h.routineId, 'habits', i)}
                className={`mh-habit-row sortable ${sort.marker('habits', i, habits.length)}`}>
                <span className="task-number mh-num" data-drag-handle title="Drag to change the order">{i + 1}.</span>
                <span className="mh-habit-name">{h.name}<small className="muted"> · {howOften(h)}</small></span>
                {view === 'WEEK' ? (
                  <span className="mh-dots">
                    {h.days.slice(shown * 7, shown * 7 + 7).map((state, d) => {
                      const index = shown * 7 + d;
                      const key = `${h.routineId}-${index}`;
                      return (
                        <button key={d} className={`mh-dot ${state.toLowerCase()} ${popped === key ? 'pop' : ''}`}
                          disabled={state === 'FUTURE'} onClick={() => tick(h, index)} onAnimationEnd={() => setPopped(null)}
                          title={`${formatDate(addDays(h.from, index))}: ${state === 'DONE' ? 'done (click to undo)' : state === 'REST' ? 'rest day' : state === 'FUTURE' ? 'still to come' : 'not done (click to tick)'}`}
                          aria-label={`${h.name} on ${addDays(h.from, index)}: ${state.toLowerCase()}`} />
                      );
                    })}
                  </span>
                ) : (
                  <span className="mh-dots">
                    {h.weeks.map((wk, j) => (
                      <span key={j} className={`mh-week-cell ${wk.met ? 'met' : wk.done > 0 ? 'part' : ''}`}
                        title={`Week of ${formatDate(wk.monday)}: ${wk.done}${wk.target ? ` of ${wk.target}` : ''}`}>
                        {wk.target ? `${wk.done}/${wk.target}` : wk.done}
                      </span>
                    ))}
                  </span>
                )}
                <span className={`mh-count ${view === 'WEEK' && w?.met ? 'met' : ''}`}>
                  {view === 'WEEK' && w ? (w.target ? `${w.done}/${w.target}` : w.done) : ''}
                </span>
                <span className="mh-sep" aria-hidden />
                <span className="mh-total" title="This month: done of the month's target">{h.monthDone}<small className="muted">/{h.monthTarget}</small></span>
                <span className={`mh-streak ${h.streak > 0 ? 'on' : ''}`} title={`${h.streak} ${h.streakUnit} in a row`}>
                  {h.streak > 0 ? <>🔥 {h.streak}<small> {h.streakUnit.slice(0, 1)}</small></> : '–'}
                </span>
              </div>
            );
          })}
          <p className="mh-from muted small">⟵ from Today and Daily Routines · click a dot to fix a day</p>
        </div>
      )}
      {choosing && <HabitsWindow month={month} onClose={() => setChoosing(false)} onSaved={onChanged} />}
    </div>
  );
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);
}
