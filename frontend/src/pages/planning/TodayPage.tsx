import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, api, formatDate, formatLongDate, formatMonthLong, isActive, monthOfWeek, todayIso, weekdayShort, type DayView, type Task } from '../../api';
import FoldCard from '../../components/FoldCard';
import JumpBar from '../../components/JumpBar';
import StatusProgress from '../../components/StatusProgress';
import { toast } from '../../components/Toast';
import { useSortable } from '../../hooks/useSortable';
import { isTouch } from '../../hooks/useTouchGrid';
import { deleteTasks, moveToNextDay, useVisibleTasks } from '../../hooks/taskActions';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { useTaskContext } from '../../hooks/useTaskContext';
import QuickBrainDump from './QuickBrainDump';
import TodayRoutines from './TodayRoutines';
import DateJump from './DateJump';
import DayRating, { ratingQuestion, ratingWord } from './DayRating';
import DayNote from './DayNote';
import AppStreak from './AppStreak';
import DayActivities from './DayActivities';
import HealthLine, { healthTitle } from '../health/HealthLine';

const doneCount = (tasks: Task[]) => tasks.filter((t) => t.status === 'DONE').length;

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? todayIso();
  const [day, setDay] = useState<DayView | null>(null);
  const [title, setTitle] = useState('');
  /** The "+ Add Priority" box on the Top 3 card. A new priority also joins its month's Backlog Tasks List. */
  const [priorityTitle, setPriorityTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dropTask = useRef<(id: number, list: 'top' | 'other', index: number) => void>(() => undefined);
  const sort = useSortable<'top' | 'other'>((id, list, index) => dropTask.current(id, list, index));
  const visible = useVisibleTasks();
  const all = day ? [...day.tasks, ...day.weekPriorities] : [];
  const context = useTaskContext(all);

  const load = useCallback(() => api.day(date).then(setDay).catch((e: Error) => setError(e.message)), [date]);
  useEffect(() => {
    load();
    window.addEventListener('tasks-changed', load);
    return () => window.removeEventListener('tasks-changed', load);
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  if (!day) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const byId = new Map(day.tasks.map((t) => [t.id, t]));
  const top = visible(day.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t));
  // The day holds two kinds of things: planned tasks (Top 3 + Other Tasks) and day-to-day activities (own card).
  const others = visible(day.tasks.filter((t) => t.kind === 'TASK' && !day.priorities.includes(t.id)));
  const activities = visible(day.tasks.filter((t) => t.kind === 'ACTIVITY'));
  // Only offer carry-forward for today or a later day, never back into the past.
  const carryForward = date >= todayIso() ? visible(day.carryForward) : [];
  const roomInTop = top.length < 3;
  const topTitle = day.today ? "Today's Top 3 Priorities" : `Top 3 Priorities for ${formatDate(date)}`;
  const rate = (stars: number | null) => {
    setDay({ ...day, rating: stars });
    run(() => api.rateDay(date, stars));
  };
  const candidates = day.weekPriorities.filter((t) => !day.priorities.includes(t.id) && isActive(t.status));

  const setTop = (ids: number[]) => run(() => api.setDayPriorities(date, ids));
  // "Task 12 in December's Backlog Tasks List": the number comes from the server (DayView.listNumbers)
  const listTip = (t: Task) => {
    const n = day.listNumbers?.[t.id];
    return n && t.planMonth ? `${t.title} · Task ${n} in ${formatMonthLong(t.planMonth).split(' ')[0]}'s Backlog Tasks List` : t.title;
  };
  const addNewPriority = (text: string) => run(async () => {
    const made = await api.addNewDayPriority(date, text);
    setPriorityTitle('');
    toast(`Also added to ${formatMonthLong(made.month).split(' ')[0]}'s Backlog Tasks List as task ${made.listNumber}`, { ms: 6000 });
  });
  const rename = (t: Task, newTitle: string) => run(() => api.updateTask(t.id, { title: newTitle }));
  const setStatus = (t: Task, status: Task['status']) => run(() => api.updateTask(t.id, { status }));

  // --- drag to reorder: within the top 3, within other tasks, or between them ---
  dropTask.current = async (id, list, index) => {
    const lists = { top: top.map((t) => t.id).filter((x) => x !== id), other: others.map((t) => t.id).filter((x) => x !== id) };
    const fromList = top.some((t) => t.id === id) ? 'top' : others.some((t) => t.id === id) ? 'other' : null;
    const source = fromList === 'top' ? top.map((t) => t.id) : fromList === 'other' ? others.map((t) => t.id) : [];
    // index counts positions in the list as shown, including the dragged task when it's in the same list
    const at = fromList === list && source.indexOf(id) < index ? index - 1 : index;
    lists[list].splice(at, 0, id);
    while (lists.top.length > 3) lists.other.unshift(lists.top.pop()!);
    const fromElsewhere = !day.tasks.some((t) => t.id === id);
    if (!fromElsewhere) {
      const all = new Map(day.tasks.map((t) => [t.id, t]));
      setDay({ ...day, priorities: lists.top, tasks: [...lists.top, ...lists.other].map((x) => all.get(x)!) });
    }
    await run(async () => {
      if (fromElsewhere) await api.moveTask(id, { to: 'DAY', date });
      if (lists.top.join() !== day.priorities.join()) await api.setDayPriorities(date, lists.top);
      await api.setDayOrder(date, [...lists.top, ...lists.other]);
    });
  };
  const quick = (t: Task) => ({
    onNextDay: () => moveToNextDay(t, todayIso(), load),
    onDelete: () => deleteTasks([t]),
  });
  const toggle = (t: Task, done: boolean) => run(() => api.updateTask(t.id, { status: done ? 'DONE' : 'OPEN' }));

  const moves = (t: Task): TaskAction[] => [
    { label: 'Carry Forward to Next Day', run: () => run(() => api.moveTask(t.id, { to: 'DAY', date: addDays(date, 1) })) },
    { label: 'Keep in This Week, No Day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) },
    { label: 'Back to the Month’s Backlog List', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    // A goal's task stays a task, so only a stand-alone task can become an activity.
    ...(t.milestoneId === null && t.monthGoalId === null
      ? [{ label: 'Make It a Day-to-Day Activity', run: () => run(() => api.updateTask(t.id, { kind: 'ACTIVITY' })) }]
      : []),
    { label: 'Cancel This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];

  const started = date <= todayIso();
  const ratingTitle = started ? ratingQuestion(day.today) : 'How will this day go?';
  /** The iPhone's cards from top to bottom. phone.css puts them in this order. */
  const cards = [
    { id: 'top', name: 'Top 3 Priorities' },
    { id: 'other', name: 'Other Important Tasks' },
    { id: 'activities', name: 'Day-to-Day Activities' },
    { id: 'routines', name: 'Daily Routines' },
    { id: 'health', name: healthTitle(date) },
    { id: 'rating', name: ratingTitle },
    { id: 'dump', name: 'My Brain Dump' },
  ];

  const progress = day.tasks.length === 0
    ? <p className="empty">Nothing planned yet. Progress shows here once you add tasks.</p>
    : <StatusProgress tasks={day.tasks} label={day.today ? "Today's Overall Progress" : 'Overall Progress'} tone="teal" />;
  const note = <DayNote date={date} note={day.note} isToday={day.today} onSave={(text) => run(() => api.noteDay(date, text))} />;

  return (
    <section className="wide today-page">
      <header className="page-head">
        <div>
          <h1>{day.today ? 'Today' : formatLongDate(date)}</h1>
          <p className="muted page-date">
            {day.today && <b>{formatLongDate(date)}</b>}
            {day.today && <AppStreak />}
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Day">
          <button onClick={() => setParams({ date: addDays(date, -1) })} aria-label="Previous day">‹</button>
          <DateJump date={date} onPick={(d) => setParams(d === todayIso() ? {} : { date: d })} />
          <button onClick={() => setParams({ date: addDays(date, 1) })} aria-label="Next day">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}
      {/* On the Mac these two are in the card below. On the iPhone that card is folded, so they stand above it, always in view */}
      {isTouch && <div className="today-progress">{progress}{started && note}</div>}
      {isTouch && <JumpBar cards={cards} />}
      <FoldCard id="rating" title={ratingTitle} ownTitle count={started && ratingWord(day.rating)} className="day-strip">
        {started ? (
          <DayRating stars={day.rating} isToday={day.today} onRate={rate}>
            {!isTouch && note}
          </DayRating>
        ) : (
          <div className="day-rating">
            <h2 className="day-rating-question">{ratingTitle}</h2>
            <span className="muted small">You can rate this day once it has started.</span>
          </div>
        )}
        {!isTouch && <div className="day-strip-progress">{progress}</div>}
      </FoldCard>
      <HealthLine date={date} />
      <div className="today-cols">
      <TodayRoutines date={date} />
      <div className="today-right">
      <FoldCard id="top" title={topTitle} emptyCount="None yet"
        count={top.length > 0 && `${doneCount(top)} of ${top.length} done`} {...sort.area('top', top.length)}>
        {top.length === 0 && <p className={`empty drop-hint ${sort.dragId !== null ? 'active' : ''}`}>Pick up to three tasks that matter most{day.today ? ' today' : ''}. {isTouch ? 'Add one here, choose ⋯ → Add to Top 3 on a task below,' : 'Drag one here, star a task below,'} or choose from this week's top 5.</p>}
        {top.map((t, i) => (
          <div key={t.id} {...sort.item(t.id, 'top', i)} className={`sortable ranked ${sort.marker('top', i, top.length)}`}>
          <span className="rank" data-drag-handle aria-label={`Priority ${i + 1}`}>{i + 1}</span>
          <TaskItem
            task={t}
            context={context}
            draggable
            onRename={(v) => rename(t, v)}
            onStatus={(st) => setStatus(t, st)}
            {...quick(t)}
            onToggle={(done) => toggle(t, done)}
            tip={listTip(t)}
            star={{ on: true, label: 'Remove from Top 3', toggle: () => setTop(day.priorities.filter((id) => id !== t.id)) }}
            actions={moves(t)}
            onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
          />
          </div>
        ))}
        {roomInTop && candidates.length > 0 && (
          <div className="suggest">
            <span className="muted small">From this week's top 5:</span>
            {candidates.map((t) => (
              <button key={t.id} className="chip-button" onClick={() => setTop([...day.priorities, t.id])}>+ {t.title}</button>
            ))}
          </div>
        )}
        {roomInTop && (
          <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (priorityTitle.trim()) addNewPriority(priorityTitle.trim()); }}>
            <input placeholder="Add a new priority" value={priorityTitle} onChange={(e) => setPriorityTitle(e.target.value)} aria-label="New priority"
              title="A new priority is also added to the month's Backlog Tasks List" />
            <button type="submit" title="Add as a Top 3 priority and to the month's Backlog Tasks List">+ Add Priority</button>
          </form>
        )}
      </FoldCard>
      <FoldCard id="other" title="Other Important Tasks (Flexible - If Time Permits)" shortTitle="Other Important Tasks" emptyCount="None yet"
        count={others.length > 0 && `${doneCount(others)} of ${others.length} done`} {...sort.area('other', others.length)}>
        {others.length === 0 && <p className="empty">No other tasks for this day.</p>}
        {carryForward.length > 0 && (
          <div className="suggest">
            <span className="muted small" title="Not finished on an earlier day this week. Click one to carry it forward to this day.">Not done earlier this week:</span>
            {carryForward.map((t) => (
              <button key={t.id} className="chip-button" title={`Carry forward from ${weekdayShort(t.plannedDate!)} to this day`}
                onClick={() => run(() => api.moveTask(t.id, { to: 'DAY', date }))}>
                ↪ {t.title} <span className="muted">· {weekdayShort(t.plannedDate!)}</span>
              </button>
            ))}
          </div>
        )}
        {others.map((t, i) => (
          <div key={t.id} {...sort.item(t.id, 'other', i)} className={`sortable ${sort.marker('other', i, others.length)}`}>
          <TaskItem
            task={t}
            context={context}
            draggable
            number={i + 1}
            onRename={(v) => rename(t, v)}
            onStatus={(st) => setStatus(t, st)}
            {...quick(t)}
            onToggle={(done) => toggle(t, done)}
            star={roomInTop ? { on: false, label: 'Add to Top 3', toggle: () => setTop([...day.priorities, t.id]) } : undefined}
            actions={moves(t)}
            onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
          />
          </div>
        ))}
        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            run(async () => {
              await api.createTask({ title, plannedDate: date });
              setTitle('');
            });
          }}
        >
          <input placeholder={day.today ? 'Add a task for today' : 'Add a task for this day'} value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit">Add</button>
        </form>
        <p className="muted small">
          {isTouch ? 'Drag a task by its number to change its order. Its ⋯ menu has the rest.' : 'Drag tasks to change their order. Double-click a task to edit it.'} Plan more in the <Link to="/month?tab=week">Month Planner</Link>.
          Unfinished top 3 tasks from earlier days wait in <Link to={`/month?month=${monthOfWeek(day.week)}&tab=week&week=${day.week}`}>this week's Week Planning</Link>.
        </p>
      </FoldCard>
      <DayActivities date={date} isToday={day.today} activities={activities} context={context} run={run} reload={load} />
      <QuickBrainDump date={date} isToday={day.today} />
      </div>
      </div>
    </section>
  );
}
