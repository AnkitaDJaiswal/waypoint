import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addMonths, api, formatMonthLong, monthOfWeek, todayIso, weekName,
  type BacklogColumn, type BacklogSort, type MonthPlanView, type LifeArea, type Task,
} from '../../api';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { BacklogTabIcon, WeekTabIcon } from '../../components/TabIcons';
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
import WeekPlanningTab from './month/WeekPlanningTab';

type Tab = 'goals' | 'backlog' | 'week';
/** How the Month Backlog list is sorted (List Order, Status or Week), remembered in the browser. */
const SORT_KEY = 'waypoint.backlog.sort';
/** How long tasks brought in from earlier months stay highlighted. */
const HIGHLIGHT_MS = 5000;

/** Reads the tab from the address. The old "tab=plan" link opens Month Backlog, or Week Planning with a week. */
function tabOf(params: URLSearchParams): Tab {
  const t = params.get('tab');
  if (t === 'week' || (t === 'plan' && params.get('week'))) return 'week';
  if (t === 'backlog' || t === 'plan') return 'backlog';
  return 'goals';
}

/**
 * In plain words: the Month Planner, in three tabs.
 * - Goal Setting: the month's top 3 goals (two thirds) beside Month Progress, "How was your month?" and
 *   Routines This Month (one third).
 * - Month Backlog: only the list, drawn like the owner's notebook: a slim red bar for tasks still open from
 *   earlier months, then the numbered Backlog Tasks List over three pages, each task with its status sign. "Sort"
 *   cuts it into Status or Week columns; numbers never change. No planning here.
 * - Week Planning: one week at a time: its Top 5 and Other Important Tasks, its days side by side, and
 *   "Pick From Backlog" to plan tasks from the list. See docs/specs/2026-12-month-backlog-and-week-planning.md.
 *
 * The page only draws: numbers, counts, columns and every rule come from the server.
 */
export default function MonthPlannerPage() {
  const [params, setParams] = useSearchParams();
  const thisMonth = todayIso().slice(0, 7);
  const month = params.get('month') ?? thisMonth;
  const tab = tabOf(params);
  /** The week on the Week Planning tab (?week=2026-W51); until chosen, the server's startWeek. */
  const chosenWeek = params.get('week');
  // Change the month, the tab or the week while keeping the others
  const go = (next: { month?: string; tab?: Tab; week?: string | null }) => {
    const m = next.month ?? month;
    const t = next.tab ?? tab;
    const w = next.week === undefined ? chosenWeek : next.week;
    setParams({ ...(m === thisMonth ? {} : { month: m }), ...(t !== 'goals' ? { tab: t } : {}), ...(t === 'week' && w ? { week: w } : {}) });
  };
  const [sort, setSortState] = useState<BacklogSort>(() => (localStorage.getItem(SORT_KEY) as BacklogSort | null) ?? 'LIST');
  const setSort = (s: BacklogSort) => { setSortState(s); localStorage.setItem(SORT_KEY, s); };
  const [columns, setColumns] = useState<BacklogColumn[] | null>(null);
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
  useEffect(() => {
    api.lifeAreas().then(setAreas).catch(() => undefined);
  }, []);
  // The Status and Week columns come from the server, fetched again whenever the list changes
  useEffect(() => {
    if (sort === 'LIST' || !view) { setColumns(null); return; }
    api.monthBacklog(month, sort).then((b) => setColumns(b.columns)).catch((e: Error) => setError(e.message));
  }, [month, sort, view]);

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
  const list = visible(view.list);
  const week = chosenWeek ?? view.startWeek;

  // Hover text: the title, then where it is planned, its goal and tag. Tags are never shown on the page itself.
  const tipOf = (t: Task) => {
    const goal = context.goalTitle(t);
    const area = context.areaName(t);
    const planned = t.plannedWeek && t.status !== 'DROPPED' ? `In ${weekName(t.plannedWeek)}` : undefined;
    return [t.title, planned, goal && `Goal: ${goal}`, area && `Tag: ${area}`].filter(Boolean).join(' · ');
  };
  const quiet = { ...context, goalTitle: () => undefined };

  const setStatus = (t: Task, status: Task['status']) => run(() => api.updateTask(t.id, { status }));
  const menu = (t: Task): TaskAction[] => t.status === 'DROPPED'
    ? [{ label: 'Bring Back', run: () => setStatus(t, 'OPEN') }]
    : [
      { label: 'Tag This Task', run: () => setTagging(t) },
      ...(t.plannedWeek ? [{ label: 'Take Out of Its Week', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) }] : []),
      { label: 'Cancel This Task', danger: true, run: () => setStatus(t, 'DROPPED') },
    ];
  /** "Week 3" for a task planned into the month's third week. */
  const weekLabel = (t: Task) => (t.plannedWeek && t.status !== 'DROPPED' && t.status !== 'DONE'
    ? weekName(t.plannedWeek).replace(/^[A-Za-z]+-Week-(\d+).*$/, 'Week $1') : undefined);
  // One numbered row of the list: status sign in front, planned rows light yellow with a "Week 3" tag
  const listRow = (t: Task, n: number) => (
    <TaskItem key={t.id} task={t} context={quiet} hideArea statusIcon draggable={t.status !== 'DROPPED'} note={brought[t.id]} number={n}
      tip={tipOf(t)} label={sort === 'WEEK' ? undefined : weekLabel(t)}
      className={`${t.id in brought ? 'just-brought' : ''} ${t.plannedWeek && t.status !== 'DROPPED' ? 'is-planned' : ''} ${t.status === 'DROPPED' ? 'is-cancelled' : ''}`}
      onToggle={(d) => setStatus(t, d ? 'DONE' : 'OPEN')} onStatus={(s) => setStatus(t, s)}
      onRename={(title) => run(() => api.updateTask(t.id, { title }))}
      onDelete={() => deleteTasks([t])} actions={menu(t)} />
  );
  const earlierRow = (t: Task) => (
    <TaskItem key={t.id} task={t} context={quiet} hideArea statusIcon draggable tip={tipOf(t)}
      onToggle={(d) => setStatus(t, d ? 'DONE' : 'OPEN')} onStatus={(s) => setStatus(t, s)}
      onRename={(title) => run(() => api.updateTask(t.id, { title }))} onDelete={() => deleteTasks([t])} actions={menu(t)} />
  );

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
        <button type="button" role="tab" aria-selected={tab === 'backlog'} className={tab === 'backlog' ? 'on' : ''} onClick={() => go({ tab: 'backlog' })}
          title="The month's whole task list, like the notebook">
          <BacklogTabIcon /> Month Backlog
        </button>
        <button type="button" role="tab" aria-selected={tab === 'week'} className={tab === 'week' ? 'on' : ''} onClick={() => go({ tab: 'week' })}
          title="Plan one week: its Top 5, other tasks and days">
          <WeekTabIcon /> Week Planning
        </button>
      </div>

      {tab === 'goals' && (
        <div className="goals-tab">
          <MonthGoals month={month} goals={view.goals} onChanged={load} />
          <div className="side-stack">
            <MonthProgressCard view={view} />
            <MonthRatingCard view={view} onRate={(stars) => run(() => api.rateMonth(month, stars))} onNote={(text) => run(() => api.noteMonth(month, text))} />
            <RoutineDots month={month} />
          </div>
        </div>
      )}

      {tab === 'backlog' && (
        <>
          <EarlierMonthsBar month={month} tasks={visible(view.fromEarlierMonths)} onBring={bringOne} onBringAll={bringAll} row={earlierRow} />
          <BacklogNotebook monthName={monthName} list={list} counts={view.listCounts} sort={sort} onSort={setSort} columns={columns}
            row={listRow}
            onAdd={(title) => run(() => api.createTask({ title, planMonth: month }))}
            onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))} />
        </>
      )}

      {tab === 'week' && (
        // Stepping past the month's edge moves the Month Planner along too
        <WeekPlanningTab week={week} onWeek={(w) => go({ week: w, month: monthOfWeek(w) })} onChanged={load} />
      )}

      {glance && <MonthGlance month={month} onClose={() => setGlance(false)} />}
      {tagging && (
        <TagPicker task={tagging} areas={areas} onClose={() => setTagging(null)}
          onPick={(id) => { const t = tagging; setTagging(null); run(() => api.tagTask(t.id, id)); }} />
      )}
    </section>
  );
}
