import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays, addMonths, api, formatMonthLong, isActive, isoWeek, monthOfWeek, todayIso, weekDates, weekName,
  type MonthPlanView, type LifeArea, type Task,
} from '../../api';
import DropZone from '../../components/DropZone';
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
import UnfinishedPriorities, { fromWhen, topThreeOn } from './month/UnfinishedPriorities';
import BacklogToggle from './month/BacklogToggle';
import WeekCard from './month/WeekCard';
import WeekFocus from './month/WeekFocus';
import AddPriority from './AddPriority';

type Tab = 'goals' | 'plan';
/**
 * Weeks you fold or unfold with the arrow are remembered in the browser. Without a choice, only this week
 * starts open (or Week 1, in a month that does not hold this week).
 */
const FOLD_KEY = 'waypoint.plan.weeks.folded';
/** Whether the Backlog Tasks List is shown beside the weeks (the ☰ icon), remembered in the browser. */
const BACKLOG_KEY = 'waypoint.plan.backlog.hidden';
/** The same choice inside the Open Week window, remembered separately. */
const WINDOW_BACKLOG_KEY = 'waypoint.week.backlog.hidden';
const readFolded = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}');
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
 *   lightly yellow, so it can be dragged again; a ticked task stays too. The ☰ icon hides the list so the
 *   weeks get wider. The switch shows every task of a week or only its Top 5 priorities. Only this week
 *   starts unfolded. "⤢ Open Week" opens a week big (WeekFocus) to plan it day by day.
 *   See docs/specs/2026-12-backlog-planning-weeks.md.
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
  const [topFiveOnly, setTopFiveOnly] = useState(false);
  const [backlogHidden, setBacklogHidden] = useState(() => localStorage.getItem(BACKLOG_KEY) === 'true');
  const [view, setView] = useState<MonthPlanView | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [foldedWeeks, setFoldedWeeks] = useState(readFolded);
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

  // Only this week starts open; a month without this week opens its Week 1
  const openByDefault = view.weeks.some((w) => w.week === thisWeek) ? thisWeek : view.weeks[0]?.week;
  const isFolded = (week: string) => foldedWeeks[week] ?? week !== openByDefault;
  const toggleWeek = (week: string) => {
    const next = { ...foldedWeeks, [week]: !isFolded(week) };
    setFoldedWeeks(next);
    localStorage.setItem(FOLD_KEY, JSON.stringify(next));
  };
  const toggleBacklog = () => {
    setBacklogHidden(!backlogHidden);
    localStorage.setItem(BACKLOG_KEY, String(!backlogHidden));
  };
  const topFiveOf = (week: string) => view.weekTopFive?.[week] ?? [];
  const setTopFive = (week: string, ids: number[]) => run(() => api.setWeekPriorities(week, ids));
  // A task dropped on a week is planned into it. In the Top 5 view it also joins the week's Top 5, if there is room.
  const dropOnWeek = (id: number, week: string) => {
    const top = topFiveOf(week);
    if (!topFiveOnly || top.includes(id)) return planInto({ id } as Task, week);
    if (top.length >= 5) {
      toast(`The Top 5 of ${weekName(week)} is full, so the task joined the week as a normal task.`);
      return planInto({ id } as Task, week);
    }
    return setTopFive(week, [...top, id]);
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
            <BacklogToggle hidden={backlogHidden} onToggle={toggleBacklog} />
            <div className="switch" role="group" aria-label="Tasks shown in the weeks">
              <button type="button" className={topFiveOnly ? '' : 'on'} aria-pressed={!topFiveOnly} onClick={() => setTopFiveOnly(false)}>All Tasks</button>
              <button type="button" className={topFiveOnly ? 'on' : ''} aria-pressed={topFiveOnly} onClick={() => setTopFiveOnly(true)}>Only Top 5 Priorities</button>
            </div>
          </div>

          <div className={`planning-layout ${backlogHidden ? 'no-backlog' : ''}`}>
            {!backlogHidden && <DropZone className="panel accent-blue backlog-list" label="Backlog Tasks List" onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))}>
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
            </DropZone>}

            <div className="weeks-grid">
              {view.weeks.map((w) => {
                const all = live.filter((t) => t.plannedWeek === w.week);
                const byId = new Map(all.map((t) => [t.id, t]));
                const top = topFiveOf(w.week).map((id) => byId.get(id)).filter((t): t is Task => !!t);
                const topDone = top.filter((t) => t.status === 'DONE').length;
                const folded = isFolded(w.week);
                return (
                  <WeekCard
                    key={w.week}
                    week={w}
                    tasks={topFiveOnly ? top : all}
                    total={topFiveOnly ? top.length : all.length}
                    done={topFiveOnly ? topDone : all.filter((t) => t.status === 'DONE').length}
                    count={topFiveOnly ? (top.length ? `${topDone} of ${top.length} ${top.length === 1 ? 'priority' : 'priorities'} done` : 'No priorities yet') : undefined}
                    empty={topFiveOnly ? 'No priorities yet.' : undefined}
                    isThisWeek={w.week === thisWeek}
                    collapsed={folded}
                    onToggle={() => toggleWeek(w.week)}
                    onOpen={() => go({ week: w.week })}
                    onDropTask={(id) => dropOnWeek(id, w.week)}
                    footer={topFiveOnly && top.length < 5 && (
                      <AddPriority
                        week={w.week}
                        month={month}
                        small
                        weekTasks={all.filter((t) => !top.includes(t) && isActive(t.status))}
                        onPick={(id) => setTopFive(w.week, [...top.map((t) => t.id), id])}
                        onCreate={(title) => run(async () => {
                          const t = await api.createTask({ title, planMonth: month });
                          await api.setWeekPriorities(w.week, [...top.map((x) => x.id), t.id]);
                        })}
                      />
                    )}
                  >
                    {topFiveOnly
                      ? top.map((t, i) => row(t, [tagButton(t)], { number: i + 1 }))
                      : all.map((t) => row(t, [tagButton(t)]))}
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
          backlog={listed}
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
