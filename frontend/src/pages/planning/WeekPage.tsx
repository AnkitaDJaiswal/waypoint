import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, api, formatMonthLong, formatRange, isoWeek, todayIso, weekdayShort, type Task, type WeekView } from '../../api';
import DropZone from '../../components/DropZone';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { useTaskContext } from '../../hooks/useTaskContext';

export default function WeekPage() {
  const [params, setParams] = useSearchParams();
  const week = params.get('week') ?? isoWeek(todayIso());
  const [view, setView] = useState<WeekView | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  const goWeek = (days: number) => setParams({ week: isoWeek(addDays(view.week.start, days)) });
  const days = Array.from({ length: 7 }, (_, i) => addDays(view.week.start, i));
  const byId = new Map(view.tasks.map((t) => [t.id, t]));
  const top = view.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const unscheduled = view.tasks.filter((t) => !t.plannedDate);
  const done = view.tasks.filter((t) => t.status === 'DONE').length;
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
            {formatRange(view.week.start, view.week.end)} · {done} of {view.tasks.length} done ·{' '}
            <Link to={`/backlog?month=${view.month}`}>{formatMonthLong(view.month)} backlog</Link>
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Week">
          <button onClick={() => goWeek(-7)} aria-label="Previous week">‹</button>
          {week !== isoWeek(today) && <button onClick={() => setParams({})}>This week</button>}
          <button onClick={() => goWeek(7)} aria-label="Next week">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      <div className="panel">
        <h2>Top 5 priorities</h2>
        {top.length === 0 && <p className="empty">Star up to five tasks below that would make this week a success.</p>}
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

      <DropZone className="panel" label="This week, no day yet" onDropTask={move(null)}>
        <h2>This week, no day yet</h2>
        {unscheduled.length === 0 && <p className="empty">Drag tasks here from a day, or add them from the <Link to={`/backlog?month=${view.month}`}>month backlog</Link>.</p>}
        {unscheduled.map((t) => item(t))}
      </DropZone>

      <div className="week-grid">
        {days.map((d) => {
          const dayTasks = view.tasks.filter((t) => t.plannedDate === d);
          return (
            <DropZone key={d} className={`day-col ${d === today ? 'is-today' : ''}`} label={`Plan for ${d}`} onDropTask={move(d)}>
              <Link to={`/today?date=${d}`} className="day-head">
                <span>{weekdayShort(d)}</span>
                <strong>{Number(d.slice(8))}</strong>
              </Link>
              {dayTasks.map((t) => item(t))}
            </DropZone>
          );
        })}
      </div>
      <p className="muted small">Drag a task onto a day to plan it, or use its ⋯ menu.</p>
    </section>
  );
}
