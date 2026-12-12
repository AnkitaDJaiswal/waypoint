import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays, addMonths, api, formatMonthLong, isActive, isoWeek, todayIso, weekDates, weekName,
  type BacklogView, type LifeArea, type Task, type TaskStatus,
} from '../../api';
import DropZone from '../../components/DropZone';
import TaskItem, { type QuickButton, type TaskAction } from '../../components/TaskItem';
import { toast } from '../../components/Toast';
import { useTaskContext } from '../../hooks/useTaskContext';
import { deleteTasks, useVisibleTasks } from '../../hooks/taskActions';
import MonthGlance from './month/MonthGlance';
import MonthGoals from './month/MonthGoals';
import MonthPicker from './month/MonthPicker';
import MonthStrip from './month/MonthStrip';
import RoutineDots from './month/RoutineDots';
import TagPicker from './month/TagPicker';
import UnfinishedPriorities, { fromWhen, topThreeOn } from './month/UnfinishedPriorities';
import WeekCard from './month/WeekCard';

type Filter = 'ALL' | Exclude<TaskStatus, 'DROPPED'>;
const FILTERS: { id: Filter; label: string; cls: string }[] = [
  { id: 'ALL', label: 'All', cls: '' },
  { id: 'OPEN', label: 'To Do', cls: 'status-open' },
  { id: 'IN_PROGRESS', label: 'In Progress', cls: 'status-in-progress' },
  { id: 'DONE', label: 'Done', cls: 'status-done' },
];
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
 * In plain words: the month's planning board. Top to bottom: the month's rating and progress, its top 3 goals
 * and routines, unfinished priorities from earlier months, then the Backlog Tasks List beside the weeks.
 */
export default function BacklogPage() {
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const month = params.get('month') ?? thisMonth;
  const [view, setView] = useState<BacklogView | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [hiddenWeeks, setHiddenWeeks] = useState(readHidden);
  const [glance, setGlance] = useState(false);
  const [tagging, setTagging] = useState<Task | null>(null);
  const [brought, setBrought] = useState<Record<number, string>>({});
  const context = useTaskContext(view ? [...view.tasks, ...view.unfinishedPriorities] : []);
  const visible = useVisibleTasks();

  const load = useCallback(() => api.backlog(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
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
  const needle = find.trim().toLowerCase();
  const matches = (t: Task) => (!needle || t.title.toLowerCase().includes(needle)) && (filter === 'ALL' || t.status === filter);
  const live = visible(view.tasks);
  // Tasks just brought in by Bring All go to the top of the list
  const unplanned = live.filter((t) => !t.plannedWeek && isActive(t.status) && matches(t))
    .sort((a, b) => Number(b.id in brought) - Number(a.id in brought));
  const unplannedDone = live.filter((t) => !t.plannedWeek && t.status === 'DONE');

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
    ...(t.plannedWeek ? [{ label: 'Back to Backlog', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) }] : []),
    { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];
  const tagButton = (t: Task): QuickButton => ({ label: '🏷', tip: 'Tag this task', run: () => setTagging(t) });
  const planButtons = (t: Task): QuickButton[] => quickWeeks.map((q) => ({
    label: q.label,
    tip: `Plan into ${weekName(q.week)}, ${weekDates(q.week)}`,
    className: 'chip-button',
    run: () => planInto(t, q.week),
  }));
  const row = (t: Task, quick: QuickButton[], note?: string) => (
    <TaskItem key={t.id} task={t} context={quiet} hideArea draggable tip={tipOf(t)} note={note}
      className={t.id in brought ? 'just-brought' : ''}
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
          <p className="muted">Month Backlog</p>
        </div>
        <div className="head-tools">
          <button type="button" onClick={() => setGlance(true)} title="See the whole month as a calendar">🗓 Month at a Glance</button>
          <div className="year-switch" role="group" aria-label="Month">
            <button onClick={() => setParams({ month: addMonths(month, -1) })} title="Previous month" aria-label="Previous month">‹</button>
            <MonthPicker month={month} onPick={(m) => setParams(m === thisMonth ? {} : { month: m })} />
            <button onClick={() => setParams({ month: addMonths(month, 1) })} title="Next month" aria-label="Next month">›</button>
          </div>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      <MonthStrip view={view} onRate={(stars) => run(() => api.rateMonth(month, stars))} onNote={(text) => run(() => api.noteMonth(month, text))} />

      <div className="filter-bar">
        <div className="chips" role="group" aria-label="Show tasks">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`chip-filter ${f.cls} ${filter === f.id ? 'on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <input type="search" className="find" placeholder="Find a task" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a task" />
      </div>

      <div className="month-row">
        <MonthGoals month={month} goals={view.goals} onChanged={load} />
        <RoutineDots month={month} />
      </div>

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

      <div className="backlog-layout">
        <DropZone className="panel accent-blue" label="Backlog Tasks List" onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))}>
          <h2 className="card-title">
            <span>Backlog Tasks List <span className="muted small title-note">(Not Yet Planned)</span></span>
            <span className="card-count">{unplanned.length} {unplanned.length === 1 ? 'task' : 'tasks'}</span>
          </h2>
          {unplanned.length === 0 && (
            <p className="empty">{needle || filter !== 'ALL' ? 'No tasks match.' : live.length ? 'Everything is planned into a week.' : `Add the first task for ${monthName} below.`}</p>
          )}
          {unplanned.map((t) => row(t, [...planButtons(t), tagButton(t)], brought[t.id]))}
          {filter === 'DONE' && unplannedDone.filter(matches).map((t) => row(t, [tagButton(t)]))}
          <form
            className="add-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              run(async () => {
                await api.createTask({ title, backlogMonth: month });
                setTitle('');
              });
            }}
          >
            <input placeholder="Add a task to the backlog" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New task" />
            <button type="submit">Add</button>
          </form>
        </DropZone>

        <div className="weeks-col">
          {view.weeks.map((w) => {
            const all = live.filter((t) => t.plannedWeek === w.week);
            const shown = all.filter(matches);
            return (
              <WeekCard
                key={w.week}
                week={w}
                tasks={shown}
                total={all.length}
                done={all.filter((t) => t.status === 'DONE').length}
                isThisWeek={w.week === thisWeek}
                collapsed={isHidden(w.week, w.end)}
                onToggle={() => toggleWeek(w.week, w.end)}
                onDropTask={(id) => planInto({ id } as Task, w.week)}
              >
                {shown.map((t) => row(t, [tagButton(t)]))}
              </WeekCard>
            );
          })}
        </div>
      </div>

      {glance && <MonthGlance month={month} onClose={() => setGlance(false)} />}
      {tagging && (
        <TagPicker task={tagging} areas={areas} onClose={() => setTagging(null)}
          onPick={(id) => { const t = tagging; setTagging(null); run(() => api.tagTask(t.id, id)); }} />
      )}
    </section>
  );
}
