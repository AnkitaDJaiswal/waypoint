import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays, addMonths, api, formatMonthLong, isoWeek, monthOfWeek, todayIso, weekDates, weekName,
  type MonthPlanView, type LifeArea, type Task, type WeekSection,
} from '../../api';
import TaskItem, { type QuickButton, type TaskAction } from '../../components/TaskItem';
import { toast } from '../../components/Toast';
import { useTaskContext } from '../../hooks/useTaskContext';
import { deleteTasks, useVisibleTasks } from '../../hooks/taskActions';
import MonthGlance from './month/MonthGlance';
import MonthGoals from './month/MonthGoals';
import MonthPicker from '../../components/MonthPicker';
import MonthProgressCard from './month/MonthProgressCard';
import MonthRatingCard from './month/MonthRatingCard';
import RoutineDots from './month/RoutineDots';
import TagPicker from './month/TagPicker';
import EarlierMonthsBar from './month/EarlierMonthsBar';
import BacklogNotebook from './month/BacklogNotebook';
import WeekBoxCard from './month/WeekBoxCard';
import WeekFocus from './month/WeekFocus';

type Tab = 'goals' | 'plan';
/** Whether the week box is hidden (☰), so the list spreads over three pages; remembered in the browser. */
const WEEK_HIDDEN_KEY = 'waypoint.plan.weekbox.hidden';
/** Whether the Backlog Tasks List is shown inside the opened-big week window, remembered separately. */
const WINDOW_BACKLOG_KEY = 'waypoint.week.backlog.hidden';
/** How long tasks brought in from earlier months stay highlighted. */
const HIGHLIGHT_MS = 5000;

/**
 * In plain words: the Month Planner, in two tabs.
 * - Goal Setting: the month's top 3 goals (two thirds) beside Month Progress, "How was your month?" and
 *   Routines This Month (one third).
 * - Backlog Planning, drawn like the owner's notebook: a slim red bar for tasks still open from earlier months,
 *   the numbered Backlog Tasks List over two pages, and one week box beside it (‹ › to step through weeks,
 *   ⤢ to open the week big with its days, ☰ to hide it so the list uses three pages). A week takes tasks only
 *   from the list: drag one into its Top 5 or Other Important Tasks. Unfinished tasks of earlier weeks wait in
 *   a red box until carried or left. See docs/specs/2026-12-backlog-planning-notebook.md.
 *
 * The page only draws: numbers, counts, week boxes and every rule come from the server (MonthPlanView).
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
  const [weekHidden, setWeekHidden] = useState(() => localStorage.getItem(WEEK_HIDDEN_KEY) === 'true');
  /** The week shown in the week box, chosen with ‹ ›; until then the server's startWeek. */
  const [shownWeek, setShownWeek] = useState<string | null>(null);
  const [view, setView] = useState<MonthPlanView | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [glance, setGlance] = useState(false);
  const [tagging, setTagging] = useState<Task | null>(null);
  const [brought, setBrought] = useState<Record<number, string>>({});
  const context = useTaskContext(view ? [...view.list, ...view.fromEarlierMonths] : []);
  const visible = useVisibleTasks();

  const load = useCallback(() => api.monthPlan(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => {
    load();
    window.addEventListener('tasks-changed', load);
    return () => window.removeEventListener('tasks-changed', load);
  }, [load]);
  useEffect(() => setShownWeek(null), [month]);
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
  const list = visible(view.list);
  const byId = new Map(list.map((t) => [t.id, t]));
  const weekCodes = view.weeks.map((w) => w.week);
  const week = shownWeek && weekCodes.includes(shownWeek) ? shownWeek : view.startWeek;
  const weekIndex = weekCodes.indexOf(week);
  const box = view.weekBoxes[weekIndex];

  // The two quick "plan" buttons: this week and next week, or the month's first two weeks for a month ahead
  const quickWeeks: { label: string; week: string }[] = month === thisMonth
    ? [{ label: '→ This Week', week: thisWeek }, { label: '→ Next Week', week: isoWeek(addDays(today, 7)) }]
    : month > thisMonth ? view.weeks.slice(0, 2).map((w, i) => ({ label: `→ Week ${i + 1}`, week: w.week })) : [];

  // Hover text: the title, then where it is planned, its goal and tag. Tags are never shown on the page itself.
  const tipOf = (t: Task) => {
    const goal = context.goalTitle(t);
    const area = context.areaName(t);
    const planned = t.plannedWeek && t.status !== 'DROPPED' ? `In ${weekName(t.plannedWeek)}` : undefined;
    return [t.title, planned, goal && `Goal: ${goal}`, area && `Tag: ${area}`].filter(Boolean).join(' · ');
  };
  const quiet = { ...context, goalTitle: () => undefined };

  const place = (id: number, into: string, section: WeekSection) => run(async () => {
    const placed = await api.placeInWeek(into, id, section);
    if (placed.topFiveWasFull) toast(`The Top 5 of ${weekName(into)} is full, so the task joined its Other Important Tasks.`);
  });
  const setStatus = (t: Task, status: Task['status']) => run(() => api.updateTask(t.id, { status }));
  const menu = (t: Task): TaskAction[] => t.status === 'DROPPED'
    ? [{ label: 'Bring Back', run: () => setStatus(t, 'OPEN') }]
    : [
      ...(t.status !== 'DONE' ? [{ label: t.status === 'IN_PROGRESS' ? 'Mark as To Do' : 'Mark as In Progress',
        run: () => setStatus(t, t.status === 'IN_PROGRESS' ? 'OPEN' : 'IN_PROGRESS') }] : []),
      ...(t.plannedWeek ? [{ label: 'Take Out of Its Week', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) }] : []),
      { label: 'Cancel This Task', danger: true, run: () => setStatus(t, 'DROPPED') },
    ];
  const tagButton = (t: Task): QuickButton => ({ label: '🏷', tip: 'Tag this task', run: () => setTagging(t) });
  const planButtons = (t: Task): QuickButton[] => quickWeeks.map((q) => ({
    label: q.label,
    tip: `Plan into ${weekName(q.week)}, ${weekDates(q.week)}`,
    className: 'chip-button',
    run: () => place(t.id, q.week, 'OTHER'),
  }));
  const taskRow = (t: Task, opts: { number?: number; circle?: boolean; quick: QuickButton[]; star?: { on: boolean; toggle: () => void; label: string }; className?: string }) => (
    <TaskItem key={t.id} task={t} context={quiet} hideArea draggable={t.status !== 'DROPPED'} note={brought[t.id]} number={opts.number} numberStyle={opts.circle ? 'circle' : 'plain'}
      tip={tipOf(t)} star={opts.star}
      className={`${t.id in brought ? 'just-brought' : ''} ${opts.className ?? ''}`}
      onToggle={(d) => setStatus(t, d ? 'DONE' : 'OPEN')} onRename={(title) => run(() => api.updateTask(t.id, { title }))}
      onDelete={() => deleteTasks([t])} actions={menu(t)} quick={opts.quick} />
  );
  // One numbered row of the notebook list. Planned rows are light yellow; done and cancelled rows keep their place.
  const listRow = (t: Task, n: number) => taskRow(t, {
    number: n,
    quick: t.status === 'OPEN' || t.status === 'IN_PROGRESS' ? [...planButtons(t), tagButton(t)] : [tagButton(t)],
    className: `${t.plannedWeek && t.status !== 'DROPPED' ? 'is-planned' : ''} ${t.status === 'DROPPED' ? 'is-cancelled' : ''}`,
  });
  const weekRow = (t: Task, opts: { section: WeekSection; number?: number }) => taskRow(t, {
    number: opts.number,
    circle: true,
    quick: [tagButton(t)],
    star: opts.section === 'TOP_FIVE'
      ? { on: true, label: 'Move to Other Important Tasks', toggle: () => place(t.id, week, 'OTHER') }
      : { on: false, label: 'Make it a Top 5 priority', toggle: () => place(t.id, week, 'TOP_FIVE') },
  });

  const highlight = (tasks: Task[]) => {
    setBrought(Object.fromEntries(tasks.map((t) => [t.id, `From ${formatMonthLong(t.planMonth ?? month).split(' ')[0]}`])));
    setTimeout(() => setBrought({}), HIGHLIGHT_MS);
  };
  const undoToast = (message: string) => toast(message, { ms: 6000, undo: async () => { await api.undo(); setBrought({}); load(); } });
  const bringOne = (t: Task) => run(async () => {
    await api.moveTask(t.id, { to: 'MONTH', month });
    highlight([t]);
  });
  const bringAll = () => run(async () => {
    const tasks = view.fromEarlierMonths;
    await api.bringUnfinished(month);
    highlight(tasks);
    undoToast(`${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} brought to the end of ${monthName}'s Backlog Tasks List`);
  });
  const decide = (action: 'CARRY' | 'LEAVE') => run(async () => {
    const n = view.notFinishedEarlierWeeks.length;
    await api.decideUnfinished(thisWeek, action);
    undoToast(action === 'CARRY' ? `${n} ${n === 1 ? 'task' : 'tasks'} carried to this week` : `${n} ${n === 1 ? 'task' : 'tasks'} left in the Backlog Tasks List`);
  });
  const hideWeek = (hidden: boolean) => {
    setWeekHidden(hidden);
    localStorage.setItem(WEEK_HIDDEN_KEY, String(hidden));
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
          <EarlierMonthsBar month={month} tasks={visible(view.fromEarlierMonths)} onBring={bringOne} onBringAll={bringAll}
            row={(t) => taskRow(t, { quick: [tagButton(t)] })} />

          <div className={`notebook-layout ${weekHidden ? 'week-hidden' : ''}`}>
            <BacklogNotebook monthName={monthName} list={list} counts={view.listCounts} pages={weekHidden ? 3 : 2}
              weekHidden={weekHidden} onShowWeek={() => hideWeek(false)} row={listRow}
              onAdd={(title) => run(() => api.createTask({ title, planMonth: month }))}
              onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))} />

            {!weekHidden && box && (
              <WeekBoxCard
                box={box}
                tasks={byId}
                canBack={weekIndex > 0}
                canForward={weekIndex < weekCodes.length - 1}
                onBack={() => setShownWeek(weekCodes[weekIndex - 1])}
                onForward={() => setShownWeek(weekCodes[weekIndex + 1])}
                onThisWeek={box.when !== 'THIS' && weekCodes.includes(thisWeek) ? () => setShownWeek(thisWeek) : undefined}
                onHide={() => hideWeek(true)}
                onOpen={() => go({ week })}
                carry={visible(view.notFinishedEarlierWeeks)}
                onCarry={() => decide('CARRY')}
                onLeave={() => decide('LEAVE')}
                onPlace={(id, section) => place(id, week, section)}
                row={weekRow}
              />
            )}
          </div>
        </>
      )}

      {openWeek && (
        <WeekFocus
          week={openWeek}
          // Inside the opened week, the list shows only tasks that still need a week
          backlog={list.filter((t) => !t.plannedWeek && (t.status === 'OPEN' || t.status === 'IN_PROGRESS'))}
          numberOf={(t) => { const i = list.indexOf(t); return i < 0 ? undefined : i + 1; }}
          backlogHidden={localStorage.getItem(WINDOW_BACKLOG_KEY) === 'true'}
          onBacklogHidden={(hidden) => localStorage.setItem(WINDOW_BACKLOG_KEY, String(hidden))}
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
