import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { addDays, api, formatDate, isActive, isoWeek, todayIso, weekDates, weekName, weekdayShort, type Task, type WeekView } from '../../../api';
import StatusProgress from '../../../components/StatusProgress';
import TaskItem, { type TaskAction } from '../../../components/TaskItem';
import { toast } from '../../../components/Toast';
import { deleteTasks, moveToNextDay, useVisibleTasks } from '../../../hooks/taskActions';
import { useSortable } from '../../../hooks/useSortable';
import { useTaskContext } from '../../../hooks/useTaskContext';
import AddPriority from '../AddPriority';
import BacklogToggle from './BacklogToggle';

/** Where a task sits after a drop: before the task shown at that index, or after the last one. */
function placeAmong(full: number[], id: number, index: number): number[] {
  const rest = full.filter((x) => x !== id);
  const from = full.indexOf(id);
  const at = from >= 0 && from < index ? index - 1 : index;
  rest.splice(Math.min(at, rest.length), 0, id);
  return rest;
}

/**
 * In plain words: one week opened big, on top of the Month Planner (the "⤢ Open Week" button on a week card).
 * It is where a week is planned day by day:
 *
 *   ☰  Dec-Week-2 (#W50)  7 to 13 Dec  This Week                 ‹ ›  ✕
 *   [ Week Progress ███████░░░░ ]
 *   [ Backlog    ] [ Top 5 Priorities ] [ Mon ] [ Tue ]
 *   [ Tasks List ] [ no-day line      ] [ Wed ] [ Thu ]
 *   [ (☰ hides)  ] [ red "still open" ] [ Fri ] [ Sat ]
 *                                       [ Sun ]
 *
 * Drag a task from the backlog onto a day or into the Top 5, between days, or up and down inside a day.
 * Close with ✕ or Esc. See docs/specs/2026-12-backlog-planning-weeks.md.
 */
export default function WeekFocus({ week, backlog, backlogHidden: hiddenAtStart, onBacklogHidden, onWeek, onClose }: {
  week: string;
  /** The month's Backlog Tasks List, shown on the left so its tasks can be dragged onto a day. */
  backlog: Task[];
  /** Whether the backlog starts hidden (the ☰ icon), and where to remember a change. */
  backlogHidden: boolean;
  onBacklogHidden: (hidden: boolean) => void;
  /** Step to another week (the ‹ › buttons). */
  onWeek: (week: string) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<WeekView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [backlogHidden, setBacklogHidden] = useState(hiddenAtStart);
  const toggleBacklog = () => { setBacklogHidden(!backlogHidden); onBacklogHidden(!backlogHidden); };
  const context = useTaskContext([...(view?.tasks ?? []), ...(view?.unfinishedEarlier ?? []), ...(view?.pendingFromEarlierWeeks ?? [])]);
  const visible = useVisibleTasks();
  const dropTask = useRef<(id: number, list: string, index: number) => void>(() => undefined);
  const sort = useSortable<string>((id, list, index) => dropTask.current(id, list, index));
  const today = todayIso();

  const load = useCallback(() => api.week(week).then(setView).catch((e: Error) => setError(e.message)), [week]);
  useEffect(() => {
    setView(null);
    load();
    window.addEventListener('tasks-changed', load);
    return () => window.removeEventListener('tasks-changed', load);
  }, [load]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  const step = (days: number) => onWeek(isoWeek(addDays(view?.week.start ?? today, days)));
  const head = (
    <div className="glance-head">
      <div className="week-focus-title">
        <BacklogToggle hidden={backlogHidden} onToggle={toggleBacklog} />
        <h2>{weekName(week)}</h2>
        <span className="muted">{weekDates(week)}</span>
        {week === isoWeek(today) && <span className="badge">This Week</span>}
      </div>
      <span className="year-switch">
        <button type="button" onClick={() => step(-7)} title="Previous week" aria-label="Previous week">‹</button>
        {week !== isoWeek(today) && <button type="button" onClick={() => onWeek(isoWeek(today))} title="Go to this week">This Week</button>}
        <button type="button" onClick={() => step(7)} title="Next week" aria-label="Next week">›</button>
        <button type="button" onClick={onClose} title="Close (Esc)" aria-label="Close">✕</button>
      </span>
    </div>
  );

  const frame = (body: ReactNode) => (
    <div className="overlay glance-overlay" onMouseDown={onClose}>
      <div className="dialog week-focus" role="dialog" aria-label={`${weekName(week)}, opened big`} onMouseDown={(e) => e.stopPropagation()}>
        {head}
        {error && <div className="card error">{error}</div>}
        {body}
      </div>
    </div>
  );

  if (!view) return frame(<p className="muted">Loading…</p>);

  const days = Array.from({ length: 7 }, (_, i) => addDays(view.week.start, i));
  const tasks = visible(view.tasks);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const top = view.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const listOf = (key: string) => tasks.filter((t) => (key === 'none' ? !t.plannedDate : t.plannedDate === key));

  const setTop = (ids: number[]) => run(() => api.setWeekPriorities(week, ids));
  const star = (t: Task) => {
    const on = view.priorities.includes(t.id);
    if (!on && view.priorities.length >= 5) return undefined;
    return { on, label: on ? 'Remove from Top 5' : 'Add to Top 5', toggle: () => setTop(on ? view.priorities.filter((id) => id !== t.id) : [...view.priorities, t.id]) };
  };

  // Drag and drop: from the backlog, inside a day, between days, to the no-day line, into the Top 5,
  // and back onto the Backlog Tasks List
  dropTask.current = async (id, list, index) => {
    const task = view.tasks.find((t) => t.id === id) ?? view.unfinishedEarlier.find((t) => t.id === id)
      ?? view.pendingFromEarlierWeeks.find((t) => t.id === id) ?? backlog.find((t) => t.id === id);
    if (!task) return;
    if (list === 'backlog') {
      if (task.plannedWeek) await run(() => api.moveTask(id, { to: 'MONTH', month: view.month }));
      return;
    }
    if (list === 'top5') {
      const ids = placeAmong(top.map((t) => t.id), id, index);
      if (ids.length > 5) {
        toast('The top 5 is full. Remove one first.');
        return;
      }
      setView({ ...view, priorities: ids });
      await setTop(ids);
      return;
    }
    const date = list === 'none' ? null : list;
    const ids = placeAmong(listOf(list).map((t) => t.id), id, index);
    // Show the new place at once, then save
    const order = new Map(ids.map((x, i) => [x, i]));
    const next = [...view.tasks.filter((t) => t.id !== id), { ...task, plannedDate: date }].sort((a, b) =>
      (a.plannedDate ?? '').localeCompare(b.plannedDate ?? '') || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    setView({ ...view, tasks: next, unfinishedEarlier: view.unfinishedEarlier.filter((t) => t.id !== id),
      pendingFromEarlierWeeks: view.pendingFromEarlierWeeks.filter((t) => t.id !== id) });
    await run(async () => {
      if (!date && task.plannedWeek !== week) await api.moveTask(id, { to: 'WEEK', week });
      else if (task.plannedDate !== date) await api.moveTask(id, date ? { to: 'DAY', date } : { to: 'UNPLAN_DAY' });
      if (date) await api.setDayOrder(date, ids);
    });
  };

  const actions = (t: Task): TaskAction[] => [
    ...(t.plannedDate ? [{ label: 'Remove from Its Day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) }] : []),
    { label: 'Back to the Backlog Tasks List', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];
  const item = (t: Task, list: string, index: number, length: number, note?: string) => (
    <div key={t.id} {...sort.item(t.id, list, index)} className={`sortable ${sort.marker(list, index, length)}`}>
      <TaskItem
        task={t}
        context={context}
        hideArea
        note={note}
        number={list === 'top5' ? index + 1 : undefined}
        draggable
        dragProps={{ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag }}
        onToggle={(d) => run(() => api.updateTask(t.id, { status: d ? 'DONE' : 'OPEN' }))}
        onStatus={(status) => run(() => api.updateTask(t.id, { status }))}
        onRename={(title) => run(() => api.updateTask(t.id, { title }))}
        onNextDay={() => moveToNextDay(t, today, load)}
        onDelete={() => deleteTasks([t])}
        star={star(t)}
        actions={actions(t)}
        onPickDay={(date) => run(() => api.moveTask(t.id, { to: 'DAY', date }))}
      />
    </div>
  );
  const listItems = (key: string) => {
    const list = listOf(key);
    return list.map((t, i) => item(t, key, i, list.length));
  };
  const startAdding = (date: string) => { setAdding(date); setNewTitle(''); };
  const addForm = (date: string) => (
    <form
      className="add-row compact"
      onSubmit={(e) => {
        e.preventDefault();
        const title = newTitle.trim();
        if (!title) return;
        setNewTitle('');
        run(() => api.createTask({ title, plannedDate: date }));
      }}
    >
      <input autoFocus placeholder={`Add a task for ${weekdayShort(date)}`} value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setAdding(null); } }} aria-label={`New task for ${weekdayShort(date)}`} />
      <button type="submit">Add</button>
    </form>
  );

  const noDay = listOf('none');
  const pending = visible(view.pendingFromEarlierWeeks);
  const topDone = top.filter((t) => t.status === 'DONE').length;
  const backlogTasks = visible(backlog);
  const backlogPlanned = backlogTasks.filter((t) => t.plannedWeek).length;
  const leftovers = (title: string, list: Task[], note: (t: Task) => string, help: string) => list.length > 0 && (
    <div className="panel accent-red">
      <h2 className="card-title"><span>{title}</span><span className="card-count">{list.length}</span></h2>
      <p className="muted small">{help}</p>
      {list.map((t) => (
        <TaskItem
          key={t.id}
          task={t}
          context={context}
          hideArea
          note={note(t)}
          draggable
          dragProps={{ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag }}
          onDelete={() => deleteTasks([t])}
          onRename={(title) => run(() => api.updateTask(t.id, { title }))}
          onStatus={(status) => run(() => api.updateTask(t.id, { status }))}
          onToggle={(d) => run(() => api.updateTask(t.id, { status: d ? 'DONE' : 'OPEN' }))}
          actions={[
            { label: 'Move to Today', run: () => run(() => api.moveTask(t.id, { to: 'DAY', date: today })) },
            { label: 'Back to the Backlog Tasks List', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
            { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
          ]}
          onPickDay={(date) => run(() => api.moveTask(t.id, { to: 'DAY', date }))}
        />
      ))}
    </div>
  );

  return frame(
    <>
      <StatusProgress tasks={tasks} label="Week Progress" tone="teal" />

      <div className={`week-focus-body ${backlogHidden ? '' : 'with-backlog'}`}>
        {!backlogHidden && (
          <div className={`panel accent-blue week-focus-backlog drop-list ${sort.isOver('backlog') ? 'over' : ''}`} aria-label="Backlog Tasks List"
            {...sort.area('backlog', backlogTasks.length)}>
            <h2 className="card-title"><span>Backlog Tasks List</span><span className="card-count">{backlogTasks.length ? `${backlogPlanned}/${backlogTasks.length} Planned` : ''}</span></h2>
            {backlogTasks.length === 0 && <p className="empty small">Nothing in this month’s backlog yet.</p>}
            {backlogTasks.map((t, i) => (
              <TaskItem
                key={t.id}
                task={t}
                context={context}
                hideArea
                number={i + 1}
                className={t.plannedWeek ? 'is-planned' : ''}
                tip={t.plannedWeek ? `${t.title} · Planned into ${weekName(t.plannedWeek)}. Drag it onto a day.` : `${t.title} · Drag it onto a day.`}
                draggable
                dragProps={{ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag }}
                onToggle={(d) => run(() => api.updateTask(t.id, { status: d ? 'DONE' : 'OPEN' }))}
                onRename={(title) => run(() => api.updateTask(t.id, { title }))}
                onDelete={() => deleteTasks([t])}
              />
            ))}
            <p className="muted small">Drag a task onto a day or into the Top 5.</p>
          </div>
        )}

        <div className="week-focus-side">
          <div className={`panel accent-blue drop-list ${sort.isOver('top5') ? 'over' : ''}`} {...sort.area('top5', top.length)}>
            <h2 className="card-title"><span>Top 5 Priorities</span><span className="card-count">{top.length ? `${topDone} of ${top.length} done` : ''}</span></h2>
            {top.length === 0 && <p className={`empty small drop-hint ${sort.dragId !== null ? 'active' : ''}`}>No priorities yet.</p>}
            {top.map((t, i) => item(t, 'top5', i, top.length, t.plannedDate ? weekdayShort(t.plannedDate) : 'no day yet'))}
            {top.length < 5 && (
              <AddPriority
                week={week}
                month={view.month}
                small
                weekTasks={tasks.filter((t) => !view.priorities.includes(t.id) && isActive(t.status))}
                onPick={(id) => setTop([...view.priorities, id])}
                onCreate={(title) => run(async () => {
                  const t = await api.createTask({ title, planMonth: view.month });
                  await api.setWeekPriorities(week, [...view.priorities, t.id]);
                })}
              />
            )}
            <p className="muted small">Or click ☆ on any task. Drag to change the order.</p>
          </div>

          {noDay.length > 0 && (
            <div className={`no-day-line drop-list ${sort.isOver('none') ? 'over' : ''}`} {...sort.area('none', noDay.length)}>
              <p className="small"><b>{noDay.length} {noDay.length === 1 ? 'task has' : 'tasks have'} no day yet.</b> <span className="muted">Drag onto a day.</span></p>
              {listItems('none')}
            </div>
          )}

          {leftovers('Top 3 Not Finished on Earlier Days', view.unfinishedEarlier,
            (t) => `was top 3 on ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`,
            'These stay where they are until you decide. Drag one onto a day or into the Top 5.')}
          {leftovers('Other Tasks Still Pending', pending,
            (t) => `from ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`,
            'Not finished in the week they were planned for. They stay until you decide: drag one onto a day, or use its menu.')}
        </div>

        <div className="week-days">
          {days.map((d) => {
            const dayTasks = listOf(d);
            const done = dayTasks.filter((t) => t.status === 'DONE').length;
            return (
              <div key={d} className={`day-box drop-list ${sort.isOver(d) ? 'over' : ''} ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}`}
                aria-label={`Plan for ${d}`} {...sort.area(d, dayTasks.length)}>
                <div className="day-box-head">
                  <Link to={d === today ? '/today' : `/today?date=${d}`} className="day-box-name" title="Open this day on the Today page">
                    <b>{weekdayShort(d)}</b> <span>{formatDate(d)}</span>
                  </Link>
                  {d === today && <span className="badge">Today</span>}
                  {dayTasks.length > 0 && <span className="card-count">{done} of {dayTasks.length} done</span>}
                </div>
                {dayTasks.length === 0 && <p className="empty small">Free day</p>}
                {listItems(d)}
                {adding === d ? addForm(d) : (
                  <button type="button" className="link-button add-link" onClick={() => startAdding(d)} title={`Add a task for ${weekdayShort(d)}`}>+ Add</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>,
  );
}
