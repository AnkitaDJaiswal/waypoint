import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, api, formatDate, formatMonthLong, formatRange, isActive, isoWeek, todayIso, weekdayShort, type Task, type WeekView } from '../../api';
import TaskItem, { STATUS_LABEL, StatusPill, type TaskAction } from '../../components/TaskItem';
import { toast } from '../../components/Toast';
import { useSortable } from '../../hooks/useSortable';
import { deleteTasks, moveToNextDay, useVisibleTasks } from '../../hooks/taskActions';
import AddPriority from './AddPriority';
import StatusProgress from '../../components/StatusProgress';
import { useTaskContext } from '../../hooks/useTaskContext';

type Filter = { status: 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'DONE'; area: string; text: string };
const NO_FILTER: Filter = { status: 'ALL', area: '', text: '' };

/** Where a task sits after a drop: before the task shown at that index, or after the last one shown. Hidden (filtered) tasks keep their places. */
function placeAmong(full: number[], shown: number[], id: number, index: number): number[] {
  const rest = full.filter((x) => x !== id);
  const anchors = shown.filter((x) => x !== id);
  const shownIndex = shown.indexOf(id);
  const at = shownIndex >= 0 && shownIndex < index ? index - 1 : index;
  if (at < anchors.length) {
    rest.splice(rest.indexOf(anchors[at]), 0, id);
  } else if (anchors.length > 0) {
    rest.splice(rest.indexOf(anchors[anchors.length - 1]) + 1, 0, id);
  } else {
    rest.push(id);
  }
  return rest;
}

export default function WeekPage() {
  const [params, setParams] = useSearchParams();
  const week = params.get('week') ?? isoWeek(todayIso());
  const [view, setView] = useState<WeekView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [adding, setAdding] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const layout = params.get('view') === 'table' ? 'table' : 'board';
  const context = useTaskContext([...(view?.tasks ?? []), ...(view?.unfinishedEarlier ?? [])]);
  const visible = useVisibleTasks();
  const dropTask = useRef<(id: number, list: string, index: number) => void>(() => undefined);
  const sort = useSortable<string>((id, list, index) => dropTask.current(id, list, index));

  const load = useCallback(() => api.week(week).then(setView).catch((e: Error) => setError(e.message)), [week]);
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

  if (!view) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const goWeek = (days: number) => setParams({ week: isoWeek(addDays(view.week.start, days)), view: layout });
  const days = Array.from({ length: 7 }, (_, i) => addDays(view.week.start, i));
  const tasks = visible(view.tasks);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const top = view.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const done = tasks.filter((t) => t.status === 'DONE').length;
  const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const toDo = tasks.filter((t) => t.status === 'OPEN').length;
  const today = todayIso();

  const areaNames = [...new Set(tasks.map((t) => context.areaName(t)).filter((n): n is string => !!n))].sort();
  const filtering = filter.status !== 'ALL' || filter.area !== '' || filter.text.trim() !== '';
  const shows = (t: Task) =>
    (filter.status === 'ALL' || t.status === filter.status) &&
    (filter.area === '' || (filter.area === '-' ? !context.areaName(t) : context.areaName(t) === filter.area)) &&
    (filter.text.trim() === '' || t.title.toLowerCase().includes(filter.text.trim().toLowerCase()));
  const listOf = (key: string) => tasks.filter((t) => (key === 'none' ? !t.plannedDate : t.plannedDate === key));

  const setTop = (ids: number[]) => run(() => api.setWeekPriorities(week, ids));
  const star = (t: Task) => {
    const on = view.priorities.includes(t.id);
    if (!on && view.priorities.length >= 5) return undefined;
    return { on, label: on ? 'Remove from Top 5' : 'Add to Top 5', toggle: () => setTop(on ? view.priorities.filter((id) => id !== t.id) : [...view.priorities, t.id]) };
  };

  // --- drag to reorder: inside a day, between days, and in the top 5 ---
  dropTask.current = async (id, list, index) => {
    const task = view.tasks.find((t) => t.id === id) ?? view.unfinishedEarlier.find((t) => t.id === id);
    if (!task) return;
    const fromOtherWeek = task.plannedWeek !== week;
    if (list === 'top5') {
      const ids = placeAmong(view.priorities, top.map((t) => t.id), id, index);
      if (ids.length > 5) {
        toast('The top 5 is full. Remove one first.');
        return;
      }
      setView({ ...view, priorities: ids });
      await setTop(ids);
      return;
    }
    const target = listOf(list);
    const ids = placeAmong(target.map((t) => t.id), target.filter(shows).map((t) => t.id), id, index);
    const date = list === 'none' ? null : list;
    // show the new place at once, then save
    const moved = { ...task, plannedDate: date };
    const others = view.tasks.filter((t) => t.id !== id);
    const order = new Map(ids.map((x, i) => [x, i]));
    const next = [...others, moved].sort((a, b) =>
      (a.plannedDate ?? '').localeCompare(b.plannedDate ?? '') || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    setView({ ...view, tasks: next, unfinishedEarlier: view.unfinishedEarlier.filter((t) => t.id !== id) });
    await run(async () => {
      if (!date && fromOtherWeek) await api.moveTask(id, { to: 'WEEK', week });
      else if (task.plannedDate !== date) await api.moveTask(id, date ? { to: 'DAY', date } : { to: 'UNPLAN_DAY' });
      if (date) await api.setDayOrder(date, ids);
    });
  };

  const actions = (t: Task): TaskAction[] => [
    ...(t.plannedDate ? [{ label: 'Remove from Its Day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) }] : []),
    { label: 'Back to the Month’s Backlog List', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];
  const item = (t: Task, list: string, index: number, length: number, note?: string) => (
    <div key={t.id} {...sort.item(t.id, list, index)} className={`sortable ${sort.marker(list, index, length)}`}>
      <TaskItem
        task={t}
        context={context}
        note={note}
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
  const listItems = (key: string, shown: Task[]) => shown.map((t, i) => item(t, key, i, shown.length));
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
        onKeyDown={(e) => { if (e.key === 'Escape') { setAdding(null); setNewTitle(''); } }} />
      <button type="submit">Add</button>
      <button type="button" className="link-button" onClick={() => { setAdding(null); setNewTitle(''); }}>Close</button>
    </form>
  );

  const unscheduled = listOf('none');
  const unscheduledShown = unscheduled.filter(shows);

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>Week {Number(week.slice(6))}</h1>
          <p className="muted">
            {formatRange(view.week.start, view.week.end)} ·{' '}
            <Link to={`/month?month=${view.month}`}>{formatMonthLong(view.month)} Planner</Link>
          </p>
        </div>
        <div className="head-tools">
        <div className="period-switch" role="group" aria-label="Layout">
          <button className={layout === 'board' ? 'on' : ''} aria-pressed={layout === 'board'} onClick={() => setParams({ week, view: 'board' })}>Days</button>
          <button className={layout === 'table' ? 'on' : ''} aria-pressed={layout === 'table'} onClick={() => setParams({ week, view: 'table' })}>Table</button>
        </div>
        <div className="year-switch" role="group" aria-label="Week">
          <button onClick={() => goWeek(-7)} aria-label="Previous week">‹</button>
          {week !== isoWeek(today) && <button onClick={() => setParams({})}>This Week</button>}
          <button onClick={() => goWeek(7)} aria-label="Next week">›</button>
        </div>
        </div>
      </header>

      <div className="progress-card">
      <StatusProgress tasks={top} label="Top 5 Priorities" />
      <StatusProgress tasks={tasks} label="Week Progress" />
      <div className="status-summary">
        <span className="status-count status-open"><b>{toDo}</b> To Do</span>
        <span className="status-count status-in-progress"><b>{inProgress}</b> In Progress</span>
        <span className="status-count status-done"><b>{done}</b> Done</span>
      </div>
      </div>

      {error && <div className="card error">{error}</div>}

      <div className="panel accent-amber" {...sort.area('top5', top.length)}>
        <div className="panel-head">
          <h2>Top 5 Priorities <span className="muted small">{top.length} of 5</span></h2>
          {top.length < 5 && (
            <AddPriority
              week={week}
              month={view.month}
              weekTasks={tasks.filter((t) => !view.priorities.includes(t.id) && isActive(t.status))}
              onPick={(id) => setTop([...view.priorities, id])}
              onCreate={(title) => run(async () => {
                const t = await api.createTask({ title, planMonth: view.month });
                await api.setWeekPriorities(week, [...view.priorities, t.id]);
              })}
            />
          )}
        </div>
        {top.length === 0 && <p className={`empty drop-hint ${sort.dragId !== null ? 'active' : ''}`}>Add up to five tasks that would make this week a success. You can also drag a task here.</p>}
        <div className="priority-list">
          {top.map((t, i) => item(t, 'top5', i, top.length, `#${i + 1} · ${t.plannedDate ? weekdayShort(t.plannedDate) : 'no day yet'}`))}
        </div>
      </div>

      {view.unfinishedEarlier.length > 0 && (
        <div className="panel attention accent-red">
          <h2>Top 3 Not Finished on Earlier Days <span className="muted small">{view.unfinishedEarlier.length}</span></h2>
          <p className="muted small">These stay where they are until you decide. Drag one onto a day below or into the top 5, pick a new day, send it back to the backlog, or drop it.</p>
          {view.unfinishedEarlier.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              context={context}
              note={`was top 3 on ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`}
              draggable
              dragProps={{ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag }}
              onDelete={() => deleteTasks([t])}
              onRename={(title) => run(() => api.updateTask(t.id, { title }))}
              onStatus={(status) => run(() => api.updateTask(t.id, { status }))}
              onToggle={(d) => run(() => api.updateTask(t.id, { status: d ? 'DONE' : 'OPEN' }))}
              actions={[
                { label: 'Move to Today', run: () => run(() => api.moveTask(t.id, { to: 'DAY', date: today })) },
                { label: 'Back to the Month’s Backlog List', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
                { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
              ]}
              onPickDay={(date) => run(() => api.moveTask(t.id, { to: 'DAY', date }))}
            />
          ))}
        </div>
      )}

      <div className="filter-bar" role="group" aria-label="Filter tasks">
        <div className="chips">
          {(['ALL', 'OPEN', 'IN_PROGRESS', 'DONE'] as const).map((s) => (
            <button key={s} className={`chip-filter ${s !== 'ALL' ? `status-${s.toLowerCase().replace('_', '-')}` : ''} ${filter.status === s ? 'on' : ''}`}
              aria-pressed={filter.status === s} onClick={() => setFilter({ ...filter, status: s })}>
              {s === 'ALL' ? 'All' : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        <select value={filter.area} onChange={(e) => setFilter({ ...filter, area: e.target.value })} aria-label="Life area">
          <option value="">All Life Areas</option>
          {areaNames.map((n) => <option key={n} value={n}>{n}</option>)}
          <option value="-">No Life Area</option>
        </select>
        <input type="search" placeholder="Find a task" value={filter.text} onChange={(e) => setFilter({ ...filter, text: e.target.value })} aria-label="Find a task" />
        {filtering && <button className="link-button" onClick={() => setFilter(NO_FILTER)}>Clear Filters</button>}
      </div>

      {layout === 'table' ? (
        <WeekTable
          tasks={tasks.filter(shows)}
          days={days}
          today={today}
          context={context}
          onStatus={(list, status) => run(() => Promise.all(list.map((t) => api.updateTask(t.id, { status }))))}
          onDay={(list, date) => run(() => Promise.all(list.map((t) => api.moveTask(t.id, date ? { to: 'DAY', date } : { to: 'UNPLAN_DAY' }))))}
          onRename={(t, title) => run(() => api.updateTask(t.id, { title }))}
          onDelete={(list) => deleteTasks(list)}
          priorities={view.priorities}
        />
      ) : (
      <>
      <div className={`panel drop-list ${sort.isOver('none') ? 'over' : ''}`} {...sort.area('none', unscheduledShown.length)}>
        <h2>This Week, No Day Yet</h2>
        {unscheduled.length === 0 && <p className="empty">Drag tasks here from a day, or add them from the <Link to={`/month?month=${view.month}`}>Month Planner</Link>.</p>}
        {listItems('none', unscheduledShown)}
      </div>

      <div className="week-days">
        {days.map((d) => {
          const dayTasks = listOf(d);
          const shown = dayTasks.filter(shows);
          const doneHere = dayTasks.filter((t) => t.status === 'DONE').length;
          return (
            <div key={d} className={`day-row drop-list ${sort.isOver(d) ? 'over' : ''} ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}`}
              aria-label={`Plan for ${d}`} {...sort.area(d, shown.length)}>
              <Link to={`/today?date=${d}`} className="day-label" title="Open this day">
                <span className="day-name">{weekdayShort(d)}</span>
                <span className="day-num">{Number(d.slice(8))}</span>
                <span className="day-month">{formatDate(d).split(' ')[1]}</span>
                {d === today && <span className="today-tag">Today</span>}
              </Link>
              <div className="day-body">
                {dayTasks.length > 0 ? (
                  <div className="day-meta">
                    <StatusProgress tasks={dayTasks} compact label={`${weekdayShort(d)} progress`} />
                    <span className="day-count">{doneHere} of {dayTasks.length} done</span>
                    {adding !== d && <button className="link-button add-link" onClick={() => { setAdding(d); setNewTitle(''); }}>+ Add</button>}
                  </div>
                ) : adding !== d && (
                  <p className="day-empty">
                    Nothing planned. Drag a task here or <button className="link-button" onClick={() => { setAdding(d); setNewTitle(''); }}>add one</button>.
                  </p>
                )}
                {listItems(d, shown)}
                {dayTasks.length > 0 && shown.length === 0 && <p className="day-empty">No tasks match the filter.</p>}
                {adding === d && addForm(d)}
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small">
        Drag tasks to reorder them, move them between days, or into the top 5. Hover a task for quick buttons: ✎ edit, → next day, 🗑 delete (you can undo).
        Click a status to move it along: To Do, In Progress, Done.
      </p>
      </>
      )}
    </section>
  );
}

type SortKey = 'title' | 'area' | 'date' | 'status';
const STATUS_RANK: Record<Task['status'], number> = { OPEN: 0, IN_PROGRESS: 1, DONE: 2, DROPPED: 3 };

function WeekTable({ tasks, days, today, context, priorities, onStatus, onDay, onRename, onDelete }: {
  tasks: Task[];
  days: string[];
  today: string;
  context: ReturnType<typeof useTaskContext>;
  priorities: number[];
  onStatus: (tasks: Task[], s: Task['status']) => void;
  onDay: (tasks: Task[], date: string | null) => void;
  onRename: (t: Task, title: string) => void;
  onDelete: (tasks: Task[]) => void;
}) {
  const [sortBy, setSortBy] = useState<{ key: SortKey; desc: boolean }>({ key: 'date', desc: false });
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const compare = (a: Task, b: Task) => {
    switch (sortBy.key) {
      case 'title': return a.title.localeCompare(b.title);
      case 'area': return (context.areaName(a) ?? '~').localeCompare(context.areaName(b) ?? '~');
      case 'status': return STATUS_RANK[a.status] - STATUS_RANK[b.status];
      default: return (a.plannedDate ?? '9999').localeCompare(b.plannedDate ?? '9999');
    }
  };
  const sorted = [...tasks].sort((a, b) => (sortBy.desc ? -1 : 1) * compare(a, b) || (a.plannedDate ?? '9999').localeCompare(b.plannedDate ?? '9999') || a.id - b.id);
  const selected = sorted.filter((t) => picked.has(t.id));
  const allPicked = sorted.length > 0 && selected.length === sorted.length;
  const clear = () => setPicked(new Set());
  const head = (key: SortKey, label: string) => (
    <th aria-sort={sortBy.key === key ? (sortBy.desc ? 'descending' : 'ascending') : 'none'}>
      <button className="sort-head" onClick={() => setSortBy({ key, desc: sortBy.key === key ? !sortBy.desc : false })}>
        {label} <span className="sort-arrow">{sortBy.key === key ? (sortBy.desc ? '▼' : '▲') : '↕'}</span>
      </button>
    </th>
  );
  return (
    <div className="panel">
      {selected.length > 0 && (
        <div className="bulk-bar" role="toolbar" aria-label="Change selected tasks">
          <b>{selected.length} selected</b>
          <span className="bulk-group">
            Status:
            <button className="status-pill status-open" onClick={() => { onStatus(selected, 'OPEN'); clear(); }}>To Do</button>
            <button className="status-pill status-in-progress" onClick={() => { onStatus(selected, 'IN_PROGRESS'); clear(); }}>In Progress</button>
            <button className="status-pill status-done" onClick={() => { onStatus(selected, 'DONE'); clear(); }}>Done</button>
          </span>
          <select value="" aria-label="Move selected to a day" onChange={(e) => { if (e.target.value) { onDay(selected, e.target.value === '-' ? null : e.target.value); clear(); } }}>
            <option value="">Move to Day…</option>
            {days.map((d) => <option key={d} value={d}>{weekdayShort(d)} {formatDate(d)}</option>)}
            <option value="-">No Day Yet</option>
          </select>
          <button className="danger" onClick={() => { onDelete(selected); clear(); }}>Delete</button>
          <button className="link-button" onClick={clear}>Cancel</button>
        </div>
      )}
      <table className="week-table">
        <thead>
          <tr>
            <th className="pick"><input type="checkbox" checked={allPicked} aria-label="Select all"
              onChange={() => setPicked(allPicked ? new Set() : new Set(sorted.map((t) => t.id)))} /></th>
            {head('title', 'Task')}{head('area', 'Life area')}<th>Day</th>{head('date', 'Date')}{head('status', 'Status')}<th aria-label="Delete" />
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && <tr><td colSpan={7} className="empty">No tasks to show.</td></tr>}
          {sorted.map((t) => (
            <tr key={t.id} className={`${t.plannedDate === today ? 'is-today' : ''} ${picked.has(t.id) ? 'is-picked' : ''} row-${t.status.toLowerCase().replace('_', '-')}`}>
              <td className="pick">
                <input type="checkbox" checked={picked.has(t.id)} aria-label={`Select ${t.title}`}
                  onChange={() => { const n = new Set(picked); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); setPicked(n); }} />
              </td>
              <td>
                <div className="cell-task">
                  <span className="area-bar" style={{ background: context.areaColor(t) ?? 'var(--line)' }} aria-hidden />
                  <EditableTitle task={t} onRename={(v) => onRename(t, v)} />
                  {priorities.includes(t.id) && <span className="star on" title="Top 5 priority"> ★</span>}
                </div>
              </td>
              <td className="muted">{context.areaName(t) ?? ''}</td>
              <td>
                <select value={t.plannedDate ?? ''} onChange={(e) => onDay([t], e.target.value || null)} aria-label={`Day for ${t.title}`}>
                  <option value="">No Day Yet</option>
                  {days.map((d) => <option key={d} value={d}>{weekdayShort(d)}</option>)}
                </select>
              </td>
              <td>{t.plannedDate ? formatDate(t.plannedDate) : <span className="muted">–</span>}</td>
              <td><StatusPill status={t.status} onChange={(st) => onStatus([t], st)} /></td>
              <td><button className="icon-button danger" title="Delete" aria-label={`Delete ${t.title}`} onClick={() => onDelete([t])}>🗑</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Click a column name to sort. Tick tasks to change many at once. Double-click a task to edit it.</p>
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
