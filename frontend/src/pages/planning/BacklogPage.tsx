import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addMonths, api, formatMonth, formatMonthLong, formatRange, isActive, todayIso, type BacklogView, type LifeArea, type Task } from '../../api';
import DropZone from '../../components/DropZone';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { useTaskContext } from '../../hooks/useTaskContext';
import { deleteTasks, useVisibleTasks } from '../../hooks/taskActions';

export default function BacklogPage() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? todayIso().slice(0, 7);
  const [view, setView] = useState<BacklogView | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const context = useTaskContext(view ? [...view.tasks, ...view.leftovers] : []);
  const visible = useVisibleTasks();

  const load = useCallback(() => api.backlog(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => {
    load();
    window.addEventListener('tasks-changed', load);
    api.lifeAreas().then(setAreas).catch(() => undefined);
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

  if (!view) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const needle = find.trim().toLowerCase();
  const matches = (t: Task) => !needle || t.title.toLowerCase().includes(needle);
  const unplanned = visible(view.tasks).filter((t) => !t.plannedWeek && isActive(t.status) && matches(t));
  const planned = visible(view.tasks).filter((t) => t.plannedWeek && matches(t));
  const doneUnplanned = view.tasks.filter((t) => !t.plannedWeek && t.status === 'DONE').length;
  const total = view.tasks.length;
  const doneTotal = view.tasks.filter((t) => t.status === 'DONE').length;

  const toggle = (t: Task, done: boolean) => run(() => api.updateTask(t.id, { status: done ? 'DONE' : 'OPEN' }));
  const planActions = (t: Task): TaskAction[] => [
    ...view.weeks
      .filter((w) => w.week !== t.plannedWeek)
      .map((w) => ({ label: `Plan into week ${Number(w.week.slice(6))} (${formatRange(w.start, w.end)})`, run: () => run(() => api.moveTask(t.id, { to: 'WEEK', week: w.week })) })),
    ...(t.plannedWeek ? [{ label: 'Back to backlog', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) }] : []),
    { label: 'Drop this task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>{formatMonthLong(month)} backlog</h1>
          <p className="muted">{total === 0 ? 'No tasks yet' : `${doneTotal} of ${total} done · ${unplanned.length} not planned into a week`}</p>
        </div>
        <div className="year-switch" role="group" aria-label="Month">
          <button onClick={() => setParams({ month: addMonths(month, -1) })} aria-label="Previous month">‹</button>
          {month !== todayIso().slice(0, 7) && <button onClick={() => setParams({})}>This month</button>}
          <button onClick={() => setParams({ month: addMonths(month, 1) })} aria-label="Next month">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      {view.leftovers.length > 0 && (
        <div className="panel attention">
          <h2>Left over from earlier months</h2>
          <p className="muted small">Open tasks that never made it into a week. Bring them into {formatMonthLong(month)}, or drop them.</p>
          {visible(view.leftovers).map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              context={context}
              note={`${formatMonth(t.backlogMonth)} backlog`}
              onToggle={(d) => toggle(t, d)}
              onDelete={() => deleteTasks([t])}
              actions={[
                { label: `Move to ${formatMonthLong(month)}`, run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month })) },
                { label: 'Drop this task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
              ]}
            />
          ))}
        </div>
      )}

      <div className="backlog-layout">
        <DropZone className="panel" label="Backlog, not planned" onDropTask={(id) => run(() => api.moveTask(id, { to: 'MONTH', month }))}>
          <div className="panel-head">
            <h2>Not planned yet</h2>
            <input type="search" className="find" placeholder="Find a task" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a task" />
          </div>
          {unplanned.length === 0 && <p className="empty">{needle ? 'No tasks match.' : 'Everything is planned into a week.'}</p>}
          {unplanned.map((t) => (
            <TaskItem key={t.id} task={t} context={context} draggable onToggle={(d) => toggle(t, d)} onRename={(title) => run(() => api.updateTask(t.id, { title }))} onDelete={() => deleteTasks([t])} actions={planActions(t)} />
          ))}
          {doneUnplanned > 0 && <p className="muted small">{doneUnplanned} done without a week.</p>}
          <form
            className="add-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              run(async () => {
                await api.createTask({ title, backlogMonth: month, lifeAreaId: areaId ? Number(areaId) : null });
                setTitle('');
              });
            }}
          >
            <input placeholder="Add a task to this month" value={title} onChange={(e) => setTitle(e.target.value)} />
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Life area">
              <option value="">No area</option>
              {areas.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <button type="submit">Add</button>
          </form>
          <p className="muted small">Tasks under your goals' milestones show up here too. Add them from a <Link to="/goals">goal</Link>.</p>
        </DropZone>

        <div className="weeks-col">
          {view.weeks.map((w) => {
            const tasks = planned.filter((t) => t.plannedWeek === w.week);
            return (
              <DropZone key={w.week} className="panel week-drop" label={`Week ${w.week}`} onDropTask={(id) => run(() => api.moveTask(id, { to: 'WEEK', week: w.week }))}>
                <div className="week-drop-head">
                  <Link to={`/week?week=${w.week}`}><strong>Week {Number(w.week.slice(6))}</strong></Link>
                  <span className="muted small">{formatRange(w.start, w.end)} · {tasks.filter((t) => t.status === 'DONE').length}/{tasks.length}</span>
                </div>
                {tasks.length === 0 && <p className="empty small">Drag tasks here</p>}
                {tasks.map((t) => (
                  <TaskItem key={t.id} task={t} context={context} draggable onToggle={(d) => toggle(t, d)} onRename={(title) => run(() => api.updateTask(t.id, { title }))} onDelete={() => deleteTasks([t])} actions={planActions(t)} />
                ))}
              </DropZone>
            );
          })}
        </div>
      </div>
    </section>
  );
}
