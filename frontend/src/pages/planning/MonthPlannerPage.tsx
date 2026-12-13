import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays, addMonths, api, formatMonthLong, isoWeek, monthOfWeek, todayIso, weekDates, weekName,
  type MonthPlanView, type LifeArea, type Task,
} from '../../api';
import DropZone from '../../components/DropZone';
import TaskItem, { type QuickButton, type TaskAction } from '../../components/TaskItem';
import { toast } from '../../components/Toast';
import { useTaskContext } from '../../hooks/useTaskContext';
import { deleteTasks, useVisibleTasks } from '../../hooks/taskActions';
import MonthGlance from './month/MonthGlance';
import MonthGoals from './month/MonthGoals';
import MonthPicker from './month/MonthPicker';
import MonthProgressCard from './month/MonthProgressCard';
import MonthRatingCard from './month/MonthRatingCard';
import RoutineDots from './month/RoutineDots';
import TagPicker from './month/TagPicker';
import UnfinishedPriorities, { fromWhen, topThreeOn } from './month/UnfinishedPriorities';
import WeekCard from './month/WeekCard';
import WeekFocus from './month/WeekFocus';

type Tab = 'goals' | 'plan';
/** Weeks you hid with the arrow are remembered in the browser (past weeks start hidden). */
const HIDDEN_KEY = 'waypoint.backlog.weeks';
const readHidden = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '{}');
  } catch {
    return {};
  }
};
/** How long tasks brought in by "Bring All" stay highlighted. */
const HIGHLIGHT_MS = 5000;

/**
 * In plain words: the Month Planner, in two tabs.
 * - Goal Setting: the month's top 3 goals (two thirds) beside Month Progress, "How was your month?" and
 *   Routines This Month (one third).
 * - Backlog Planning: unfinished priorities from earlier months, then the Backlog Tasks List (one third)
 *   beside the weeks (two thirds), where tasks are dragged onto a week. A planned task stays in the list,
 *   lightly yellow, so it can be dragged again; a ticked task stays too. The ⤢ on a week opens it big
 *   (WeekFocus) to plan it day by day; this replaced the old Week Planner page.
 */
export default function MonthPlannerPage() {
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const month = params.get('month') ?? thisMonth;
  const tab: Tab = params.get('tab') === 'plan' ? 'plan' : 'goals';
  /** The week opened big (?week=2026-W50), or null. It sits in the address so Back and bookmarks work. */
  const openWeek = params.get('week');
  // Change the month, the tab or the open week while keeping the others
  const go = (next: { month?: string; tab?: Tab; week?: string | null }) => {
    const m = next.month ?? month;
    const t = next.tab ?? tab;
    const w = next.week === undefined ? openWeek : next.week;
    setParams({ ...(m === thisMonth ? {} : { month: m }), ...(t === 'plan' ? { tab: 'plan' } : {}), ...(w ? { week: w } : {}) });
  };
  const [topThreeOnly, setTopThreeOnly] = useState(false);
  const [view, setView] = useState<MonthPlanView | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hiddenWeeks, setHiddenWeeks] = useState(readHidden);
  const [glance, setGlance] = useState(false);
  const [tagging, setTagging] = useState<Task | null>(null);
  const [brought, setBrought] = useState<Record<number, string>>({});
  const context = useTaskContext(view ? [...view.tasks, ...view.unfinishedPriorities] : []);
  const visible = useVisibleTasks();

  const load = useCallback(() => api.monthPlan(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => {
    load();
    window.addEventListener('tasks-changed', load);
    return () => window.removeEventListener('tasks-changed', load);
  }, [load]);
  useEffect(() => {
    api.lifeAreas().then(setAreas).catch(() => undefined);
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  if (!view) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const monthName = formatMonthLong(month).split(' ')[0];
  const thisWeek = isoWeek(today);
  const live = visible(view.tasks);
  // Every task of the month stays in the list: planned ones (light yellow) and ticked ones too.
  // Tasks just brought in by Bring All go to the top.
  const listed = [...live].sort((a, b) => Number(b.id in brought) - Number(a.id in brought));
  const plannedCount = live.filter((t) => t.plannedWeek).length;

  // The two quick "plan" buttons: this week and next week, or the month's first two weeks for a month ahead
  const quickWeeks: { label: string; week: string }[] = month === thisMonth
    ? [{ label: '→ This Week', week: thisWeek }, { label: '→ Next Week', week: isoWeek(addDays(today, 7)) }]
    : month > thisMonth ? view.weeks.slice(0, 2).map((w, i) => ({ label: `→ Week ${i + 1}`, week: w.week })) : [];

  // Hover text: the title, then its goal and tag. Tags are never shown on the page itself.
  const tipOf = (t: Task) => {
    const goal = context.goalTitle(t);
    const area = context.areaName(t);
    return [t.title, goal && `Goal: ${goal}`, area && `Tag: ${area}`].filter(Boolean).join(' · ');
  };
  const quiet = { ...context, goalTitle: () => undefined };

  const toggle = (t: Task, done: boolean) => run(() => api.updateTask(t.id, { status: done ? 'DONE' : 'OPEN' }));
  const planInto = (t: Task, week: string) => run(() => api.moveTask(t.id, { to: 'WEEK', week }));
  const menu = (t: Task): TaskAction[] => [
    ...(t.plannedWeek ? [{ label: 'Take Out of Its Week', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) }] : []),
    { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];
  const tagButton = (t: Task): QuickButton => ({ label: '🏷', tip: 'Tag this task', run: () => setTagging(t) });
  const planButtons = (t: Task): QuickButton[] => quickWeeks.map((q) => ({
    label: q.label,
    tip: `Plan into ${weekName(q.week)}, ${weekDates(q.week)}`,
    className: 'chip-button',
    run: () => planInto(t, q.week),
  }));
  const plannedTip = (t: Task) => (t.plannedWeek ? `Planned into ${weekName(t.plannedWeek)}. Drag it onto another week to move it.` : undefined);
  const row = (t: Task, quick: QuickButton[], opts: { note?: string; number?: number; inList?: boolean } = {}) => (
    <TaskItem key={t.id} task={t} context={quiet} hideArea draggable note={opts.note} number={opts.number}
      tip={[tipOf(t), opts.inList ? plannedTip(t) : undefined].filter(Boolean).join(' · ')}
      className={`${t.id in brought ? 'just-brought' : ''} ${opts.inList && t.plannedWeek ? 'is-planned' : ''}`}
      onToggle={(d) => toggle(t, d)} onRename={(title) => run(() => api.updateTask(t.id, { title }))}
      onDelete={() => deleteTasks([t])} actions={menu(t)} quick={quick} />
  );

  const bringAll = () => run(async () => {
    const tasks = view.unfinishedPriorities;
    const from = fromWhen(tasks);
    await api.bringUnfinished(month);
    const notes = Object.fromEntries(tasks.map((t) => [t.id, `From ${from} · ${topThreeOn(t)}`]));
    setBrought(notes);
    setTimeout(() => setBrought({}), HIGHLIGHT_MS);
    toast(`${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} brought into ${monthName}'s Backlog Tasks List`, {
      ms: 6000,
      undo: async () => {
        await api.undo();
        setBrought({});
        load();
      },
    });
  });

  const isHidden = (week: string, end: string) => hiddenWeeks[week] ?? end < today;
  const toggleWeek = (week: string, end: string) => {
    const next = { ...hiddenWeeks, [week]: !isHidden(week, end) };
    setHiddenWeeks(next);
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
  };

  return (
    <section className="wide month-page">
      <header className="page-head">
        <div>
          <h1 className="month-title">{formatMonthLong(month)}</h1>
          <p className="muted">Month Planner</p>
        </div>
        <div className="head-tools">
          <button type="button" onClick={() => setGlance(true)} title="See the whole month as a calendar">🗓 Month at a Glance</button>
          <div className="year-switch" role="group" aria-label="Month">
            <button onClick={() => go({ month: addMonths(month, -1) })} title="Previous month" aria-label="Previous month">‹</button>
            <MonthPicker month={month} onPick={(m) => go({ month: m })} />
            <button onClick={() => go({ month: addMonths(month, 1) })} title="Next month" aria-label="Next month">›</button>
          </div>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      <div className="page-tabs" role="tablist" aria-label="Month Planner">
        <button type="button" role="tab" aria-selected={tab === 'goals'} className={tab === 'goals' ? 'on' : ''} onClick={() => go({ tab: 'goals' })}>
          🎯 Goal Setting
        </button>
        <button type="button" role="tab" aria-selected={tab === 'plan'} className={tab === 'plan' ? 'on' : ''} onClick={() => go({ tab: 'plan' })}>
          📋 Backlog Planning
        </button>
      </div>

      {tab === 'goals' ? (
        <div className="goals-tab">
          <MonthGoals month={month} goals={view.goals} onChanged={load} />
          <div className="side-stack">
            <MonthProgressCard view={view} />
            <MonthRatingCard view={view} onRate={(stars) => run(() => api.rateMonth(month, stars))} onNote={(text) => run(() => api.noteMonth(month, text))} />
            <RoutineDots month={month} />
          </div>
        </div>
      ) : (
        <>
          {month >= thisMonth && (
            <UnfinishedPriorities
              month={month}
              tasks={visible(view.unfinishedPriorities)}
              targetWeek={month === thisMonth ? thisWeek : view.weeks[0]?.week ?? null}
              onWeek={(t, week) => planInto(t, week)}
              onBacklog={(t) => run(() => api.moveTask(t.id, { to: 'MONTH', month }))}
              onDrop={(t) => run(() => api.updateTask(t.id, { status: 'DROPPED' }))}
              onBringAll={bringAll}
            />
          )}

          <div className="switch-row">
            <div className="switch" role="group" aria-label="Tasks shown in the weeks">
              <button type="button" className={topThreeOnly ? '' : 'on'} aria-pressed={!topThreeOnly} onClick={() => setTopThreeOnly(false)}>All Tasks</button>
              <button type="button" className={topThreeOnly ? 'on' : ''} aria-pressed={topThreeOnly} onClick={() => setTopThreeOnly(true)}>Only Top 3 Priorities</button>
            </div>
            {topThreeOnly && <span className="muted small">Showing only tasks that were in a day’s Top 3. The Backlog Tasks List always shows everything.</span>}
          </div>

          <div className="planning-layout">
            <DropZone className="panel accent-blue backlog-list" label="Backlog Tasks List" onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))}>
              <h2 className="card-title">
                <span>Backlog Tasks List{listed.length === 0 && <span className="muted small title-note"> (Not Yet Planned)</span>}</span>
                <span className="card-count">{listed.length ? `${plannedCount}/${listed.length} Tasks Planned` : '0 tasks'}</span>
              </h2>
              {listed.length === 0 && <p className="empty">Add the first task for {monthName} below, then drag it onto a week.</p>}
              {listed.map((t, i) => row(t, t.status === 'DONE' ? [tagButton(t)] : [...planButtons(t), tagButton(t)], { note: brought[t.id], number: i + 1, inList: true }))}
              <form
                className="add-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!title.trim()) return;
                  run(async () => {
                    await api.createTask({ title, planMonth: month });
                    setTitle('');
                  });
                }}
              >
                <input placeholder="Add a task to the backlog" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New task" />
                <button type="submit">Add Task</button>
              </form>
              <p className="muted small">Drag a task onto any week.</p>
            </DropZone>

            <div className="weeks-grid">
              {view.weeks.map((w) => {
                const all = live.filter((t) => t.plannedWeek === w.week);
                const topIds = new Set(view.weekTopThree?.[w.week] ?? []);
                const top = all.filter((t) => topIds.has(t.id));
                const shown = topThreeOnly ? top : all;
                const topDone = top.filter((t) => t.status === 'DONE').length;
                return (
                  <WeekCard
                    key={w.week}
                    week={w}
                    tasks={shown}
                    total={all.length}
                    done={all.filter((t) => t.status === 'DONE').length}
                    count={topThreeOnly ? (top.length ? `${topDone} of ${top.length} ${top.length === 1 ? 'priority' : 'priorities'} done` : '') : undefined}
                    empty={topThreeOnly && all.length ? 'No Top 3 priorities in this week yet.' : undefined}
                    isThisWeek={w.week === thisWeek}
                    collapsed={isHidden(w.week, w.end)}
                    onToggle={() => toggleWeek(w.week, w.end)}
                    onOpen={() => go({ week: w.week })}
                    onDropTask={(id) => planInto({ id } as Task, w.week)}
                  >
                    {shown.map((t) => row(t, [tagButton(t)]))}
                  </WeekCard>
                );
              })}
            </div>
          </div>
        </>
      )}

      {openWeek && (
        <WeekFocus
          week={openWeek}
          // Stepping past the month's edge moves the Month Planner along too
          onWeek={(w) => go({ week: w, month: monthOfWeek(w) })}
          onClose={() => { go({ week: null }); load(); }}
        />
      )}
      {glance && <MonthGlance month={month} onClose={() => setGlance(false)} />}
      {tagging && (
        <TagPicker task={tagging} areas={areas} onClose={() => setTagging(null)}
          onPick={(id) => { const t = tagging; setTagging(null); run(() => api.tagTask(t.id, id)); }} />
      )}
    </section>
  );
}
