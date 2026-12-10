import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, api, formatDate, formatMonthLong, formatRange, isActive, isoWeek, todayIso, weekdayShort, type Task, type WeekView } from '../../api';
import DropZone from '../../components/DropZone';
import TaskItem, { StatusPill, type TaskAction } from '../../components/TaskItem';
import AddPriority from './AddPriority';
import StatusProgress from '../../components/StatusProgress';
import { useTaskContext } from '../../hooks/useTaskContext';

export default function WeekPage() {
  const [params, setParams] = useSearchParams();
  const week = params.get('week') ?? isoWeek(todayIso());
  const [view, setView] = useState<WeekView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const layout = params.get('view') === 'table' ? 'table' : 'board';
  const context = useTaskContext(view?.tasks ?? []);

  const load = useCallback(() => api.week(week).then(setView).catch((e: Error) => setError(e.message)), [week]);
  useEffect(() => {
    load();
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

  if (!view) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const goWeek = (days: number) => setParams({ week: isoWeek(addDays(view.week.start, days)), view: layout });
  const days = Array.from({ length: 7 }, (_, i) => addDays(view.week.start, i));
  const byId = new Map(view.tasks.map((t) => [t.id, t]));
  const top = view.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const unscheduled = view.tasks.filter((t) => !t.plannedDate);
  const done = view.tasks.filter((t) => t.status === 'DONE').length;
  const inProgress = view.tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const toDo = view.tasks.filter((t) => t.status === 'OPEN').length;
  const today = todayIso();

  const setTop = (ids: number[]) => run(() => api.setWeekPriorities(week, ids));
  const star = (t: Task) => {
    const on = view.priorities.includes(t.id);
    if (!on && view.priorities.length >= 5) return undefined;
    return { on, label: on ? 'Remove from top 5' : 'Add to top 5', toggle: () => setTop(on ? view.priorities.filter((id) => id !== t.id) : [...view.priorities, t.id]) };
  };
  const actions = (t: Task): TaskAction[] => [
    ...(t.plannedDate ? [{ label: 'Remove from its day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) }] : []),
    { label: 'Back to month backlog', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    { label: 'Drop this task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];
  const item = (t: Task, note?: string) => (
    <TaskItem
      key={t.id}
      task={t}
      context={context}
      note={note}
      draggable
      onToggle={(d) => run(() => api.updateTask(t.id, { status: d ? 'DONE' : 'OPEN' }))}
      onStatus={(status) => run(() => api.updateTask(t.id, { status }))}
      onRename={(title) => run(() => api.updateTask(t.id, { title }))}
      star={star(t)}
      actions={actions(t)}
      onPickDay={(date) => run(() => api.moveTask(t.id, { to: 'DAY', date }))}
    />
  );
  const move = (date: string | null) => (id: number) =>
    run(() => api.moveTask(id, date ? { to: 'DAY', date } : { to: 'WEEK', week }));

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>Week {Number(week.slice(6))}</h1>
          <p className="muted">
            {formatRange(view.week.start, view.week.end)} ·{' '}
            <Link to={`/backlog?month=${view.month}`}>{formatMonthLong(view.month)} backlog</Link>
          </p>
        </div>
        <div className="head-tools">
        <div className="period-switch" role="group" aria-label="Layout">
          <button className={layout === 'board' ? 'on' : ''} aria-pressed={layout === 'board'} onClick={() => setParams({ week, view: 'board' })}>Days</button>
          <button className={layout === 'table' ? 'on' : ''} aria-pressed={layout === 'table'} onClick={() => setParams({ week, view: 'table' })}>Table</button>
        </div>
        <div className="year-switch" role="group" aria-label="Week">
          <button onClick={() => goWeek(-7)} aria-label="Previous week">‹</button>
          {week !== isoWeek(today) && <button onClick={() => setParams({})}>This week</button>}
          <button onClick={() => goWeek(7)} aria-label="Next week">›</button>
        </div>
        </div>
      </header>

      <div className="progress-card">
      <StatusProgress tasks={top} label="Top 5 priorities" />
      <StatusProgress tasks={view.tasks} label="Week progress" />
      <div className="status-summary">
        <span className="status-count status-open"><b>{toDo}</b> To Do</span>
        <span className="status-count status-in-progress"><b>{inProgress}</b> In Progress</span>
        <span className="status-count status-done"><b>{done}</b> Done</span>
      </div>
      </div>

      {error && <div className="card error">{error}</div>}

      <div className="panel accent-amber">
        <div className="panel-head">
          <h2>Top 5 priorities <span className="muted small">{top.length} of 5</span></h2>
          {top.length < 5 && (
            <AddPriority
              week={week}
              month={view.month}
              weekTasks={view.tasks.filter((t) => !view.priorities.includes(t.id) && isActive(t.status))}
              onPick={(id) => setTop([...view.priorities, id])}
              onCreate={(title) => run(async () => {
                const t = await api.createTask({ title, backlogMonth: view.month });
                await api.setWeekPriorities(week, [...view.priorities, t.id]);
              })}
            />
          )}
        </div>
        {top.length === 0 && <p className="empty">Add up to five tasks that would make this week a success.</p>}
        <ol className="priority-list">
          {top.map((t, i) => (
            <li key={t.id}>
              {item(t, t.plannedDate ? weekdayShort(t.plannedDate) : 'no day yet')}
              <span className="row-tools">
                <button aria-label="Move up" disabled={i === 0} onClick={() => { const ids = [...view.priorities]; [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; setTop(ids); }}>↑</button>
                <button aria-label="Move down" disabled={i === top.length - 1} onClick={() => { const ids = [...view.priorities]; [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; setTop(ids); }}>↓</button>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {layout === 'table' ? (
        <WeekTable
          tasks={view.tasks}
          days={days}
          today={today}
          context={context}
          onStatus={(t, status) => run(() => api.updateTask(t.id, { status }))}
          onDay={(t, date) => run(() => api.moveTask(t.id, date ? { to: 'DAY', date } : { to: 'UNPLAN_DAY' }))}
          onRename={(t, title) => run(() => api.updateTask(t.id, { title }))}
          priorities={view.priorities}
        />
      ) : (
      <>
      <DropZone className="panel" label="This week, no day yet" onDropTask={move(null)}>
        <h2>This week, no day yet</h2>
        {unscheduled.length === 0 && <p className="empty">Drag tasks here from a day, or add them from the <Link to={`/backlog?month=${view.month}`}>month backlog</Link>.</p>}
        {unscheduled.map((t) => item(t))}
      </DropZone>

      <div className="week-days">
        {days.map((d) => {
          const dayTasks = view.tasks.filter((t) => t.plannedDate === d);
          const doneHere = dayTasks.filter((t) => t.status === 'DONE').length;
          return (
            <DropZone key={d} className={`day-row ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}`} label={`Plan for ${d}`} onDropTask={move(d)}>
              <Link to={`/today?date=${d}`} className="day-label" title="Open this day">
                <span className="day-name">{weekdayShort(d)}</span>
                <span className="day-num">{Number(d.slice(8))}</span>
                <span className="day-month">{formatDate(d).split(' ')[1]}</span>
                {d === today && <span className="today-tag">Today</span>}
              </Link>
              <div className="day-body">
                {dayTasks.length > 0 ? (
                  <>
                    <div className="day-meta">
                      <StatusProgress tasks={dayTasks} compact label={`${weekdayShort(d)} progress`} />
                      <span className="day-count">{doneHere} of {dayTasks.length} done</span>
                    </div>
                    {dayTasks.map((t) => item(t))}
                  </>
                ) : (
                  <p className="day-empty">Nothing planned. Drag a task here.</p>
                )}
              </div>
            </DropZone>
          );
        })}
      </div>
      <p className="muted small">Drag a task onto a day to plan it, or use its ⋯ menu. Click a status to move it along: To Do, In Progress, Done. Double-click a task to edit it.</p>
      </>
      )}
    </section>
  );
}

function WeekTable({ tasks, days, today, context, priorities, onStatus, onDay, onRename }: {
  tasks: Task[];
  days: string[];
  today: string;
  context: ReturnType<typeof useTaskContext>;
  priorities: number[];
  onStatus: (t: Task, s: Task['status']) => void;
  onDay: (t: Task, date: string | null) => void;
  onRename: (t: Task, title: string) => void;
}) {
  const sorted = [...tasks].sort((a, b) => (a.plannedDate ?? '9999').localeCompare(b.plannedDate ?? '9999') || a.id - b.id);
  return (
    <div className="panel">
      <table className="week-table">
        <thead>
          <tr><th>Task</th><th>Life area</th><th>Day</th><th>Date</th><th>Status</th></tr>
        </thead>
        <tbody>
          {sorted.length === 0 && <tr><td colSpan={5} className="empty">Nothing planned this week yet.</td></tr>}
          {sorted.map((t) => (
            <tr key={t.id} className={`${t.plannedDate === today ? 'is-today' : ''} row-${t.status.toLowerCase().replace('_', '-')}`}>
              <td>
                <div className="cell-task">
                  <span className="area-bar" style={{ background: context.areaColor(t) ?? 'var(--line)' }} aria-hidden />
                  <EditableTitle task={t} onRename={(v) => onRename(t, v)} />
                  {priorities.includes(t.id) && <span className="star on" title="Top 5 priority"> ★</span>}
                </div>
              </td>
              <td className="muted">{context.areaName(t) ?? ''}</td>
              <td>
                <select value={t.plannedDate ?? ''} onChange={(e) => onDay(t, e.target.value || null)} aria-label={`Day for ${t.title}`}>
                  <option value="">No day yet</option>
                  {days.map((d) => <option key={d} value={d}>{weekdayShort(d)}</option>)}
                </select>
              </td>
              <td>{t.plannedDate ? formatDate(t.plannedDate) : <span className="muted">–</span>}</td>
              <td><StatusPill status={t.status} onChange={(st) => onStatus(t, st)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Click a status to move it along. Double-click a task to edit it.</p>
    </div>
  );
}

function EditableTitle({ task, onRename }: { task: Task; onRename: (title: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(task.title);
  if (!editing) {
    return <span className={`task-title ${task.status === 'DONE' ? 'is-done-text' : ''}`} onDoubleClick={() => { setValue(task.title); setEditing(true); }} title="Double-click to edit">{task.title}</span>;
  }
  const save = () => { setEditing(false); if (value.trim() && value.trim() !== task.title) onRename(value.trim()); };
  return (
    <input className="task-edit" autoFocus value={value} onChange={(e) => setValue(e.target.value)} onBlur={save}
      onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }} aria-label="Task title" />
  );
}
