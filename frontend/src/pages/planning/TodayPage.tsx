import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, aiApi, api, formatDate, formatLongDate, isActive, todayIso, weekdayShort, type DayView, type Task, type Top3Suggestion } from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';
import StatusProgress from '../../components/StatusProgress';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { useTaskContext } from '../../hooks/useTaskContext';
import QuickBrainDump from './QuickBrainDump';
import TodayRoutines from './TodayRoutines';

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? todayIso();
  const [day, setDay] = useState<DayView | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const aiReady = useAiReady();
  const [top3, setTop3] = useState<Top3Suggestion | null>(null);
  const [dragId, setDragIdState] = useState<number | null>(null);
  const [dropAt, setDropAtState] = useState<{ list: 'top' | 'other'; index: number } | null>(null);
  // Refs hold the latest values, because a drop can arrive before React re-renders after the last dragover
  const dragRef = useRef<number | null>(null);
  const dropRef = useRef<{ list: 'top' | 'other'; index: number } | null>(null);
  const setDragId = (v: number | null) => { dragRef.current = v; setDragIdState(v); };
  const setDropAt = (v: { list: 'top' | 'other'; index: number } | null) => { dropRef.current = v; setDropAtState(v); };
  const all = day ? [...day.tasks, ...day.unfinishedEarlier, ...day.weekPriorities] : [];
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
  const top = day.priorities.map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const others = day.tasks.filter((t) => !day.priorities.includes(t.id));
  const doneCount = day.tasks.filter((t) => t.status === 'DONE').length;
  const roomInTop = top.length < 3;
  const candidates = day.weekPriorities.filter((t) => !day.priorities.includes(t.id) && isActive(t.status));

  const setTop = (ids: number[]) => run(() => api.setDayPriorities(date, ids));
  const rename = (t: Task, newTitle: string) => run(() => api.updateTask(t.id, { title: newTitle }));
  const setStatus = (t: Task, status: Task['status']) => run(() => api.updateTask(t.id, { status }));

  // --- drag to reorder: within the top 3, within other tasks, or between them ---
  const endDrag = () => { setDragId(null); setDropAt(null); };
  const dropOn = async () => {
    const id = dragRef.current;
    const target = dropRef.current;
    endDrag();
    if (id === null || !target) return;
    const topIds = top.map((t) => t.id);
    const otherIds = others.map((t) => t.id);
    const lists = { top: topIds, other: otherIds };
    let index = target.index;
    for (const key of ['top', 'other'] as const) {
      const at = lists[key].indexOf(id);
      if (at >= 0) {
        lists[key].splice(at, 1);
        if (key === target.list && at < index) index -= 1;
      }
    }
    lists[target.list].splice(index, 0, id);
    while (lists.top.length > 3) lists.other.unshift(lists.top.pop()!);
    const fromElsewhere = !day.tasks.some((t) => t.id === id);
    // Show the new order at once, then save it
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
  const sortable = (list: 'top' | 'other', index: number): React.HTMLAttributes<HTMLDivElement> => ({
    onDragStart: (e) => setDragId(Number(e.currentTarget.dataset.id ?? 0) || null),
    onDragOver: (e) => {
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      const i = e.clientY < r.top + r.height / 2 ? index : index + 1;
      if (dropRef.current?.list !== list || dropRef.current.index !== i) setDropAt({ list, index: i });
    },
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); dropOn(); },
    onDragEnd: endDrag,
  });
  const listDrop = (list: 'top' | 'other', length: number) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (!dropRef.current || dropRef.current.list !== list) setDropAt({ list, index: length });
    },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); dropOn(); },
  });
  const marker = (list: 'top' | 'other', index: number, length: number) =>
    dragId !== null && dropAt?.list === list
      ? dropAt.index === index ? 'drop-before' : index === length - 1 && dropAt.index === length ? 'drop-after' : ''
      : '';
  const toggle = (t: Task, done: boolean) => run(() => api.updateTask(t.id, { status: done ? 'DONE' : 'OPEN' }));

  const moves = (t: Task, opts: { fromEarlier?: boolean } = {}): TaskAction[] => [
    ...(opts.fromEarlier
      ? [{ label: day.today ? 'Move to today' : `Move to ${formatDate(date)}`, run: () => run(() => api.moveTask(t.id, { to: 'DAY', date })) }]
      : [{ label: 'Move to next day', run: () => run(() => api.moveTask(t.id, { to: 'DAY', date: addDays(date, 1) })) }]),
    ...(opts.fromEarlier ? [] : [{ label: 'Keep in this week, no day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) }]),
    { label: 'Back to month backlog', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    { label: 'Drop this task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];

  return (
    <section>
      <header className="page-head">
        <div>
          <h1>{day.today ? 'Today' : formatLongDate(date)}</h1>
          <p className="muted">
            {day.today && `${formatLongDate(date)} · `}
            {day.tasks.length === 0 ? 'Nothing planned yet' : `${doneCount} of ${day.tasks.length} done`}
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Day">
          <button onClick={() => setParams({ date: addDays(date, -1) })} aria-label="Previous day">‹</button>
          {!day.today && <button onClick={() => setParams({})}>Today</button>}
          <button onClick={() => setParams({ date: addDays(date, 1) })} aria-label="Next day">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      {day.tasks.length > 0 && (
        <div className="progress-card">
          <StatusProgress tasks={top} label="Top 3" />
          <StatusProgress tasks={day.tasks} label={day.today ? "Today's progress" : 'Day progress'} />
        </div>
      )}

      {day.unfinishedEarlier.length > 0 && (
        <div className="panel attention">
          <h2>Top 3 not finished on earlier days</h2>
          <p className="muted small">These stay where they are until you decide. Drag one into today, move it, send it back to the backlog, or drop it.</p>
          {day.unfinishedEarlier.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              context={context}
              note={`planned ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`}
              draggable
              dragProps={{ onDragStart: () => setDragId(t.id), onDragEnd: endDrag }}
              onRename={(v) => rename(t, v)}
              onStatus={(st) => setStatus(t, st)}
              onToggle={(done) => toggle(t, done)}
              actions={moves(t, { fromEarlier: true })}
              onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
            />
          ))}
        </div>
      )}

      <div className="panel accent-amber" {...listDrop('top', top.length)}>
        <div className="panel-head">
          <h2>Top 3</h2>
          {aiReady && !top3 && (
            <AiButton
              label={top.length ? 'Suggest a different top 3' : 'Suggest my top 3'}
              busyLabel="Looking at your plan…"
              onClick={async () => setTop3(await aiApi.top3(date))}
            />
          )}
        </div>
        {top3 && (
          <div className="ai-box">
            <span className="ai-label">Local AI suggests</span>
            {top3.picks.length === 0 ? (
              <p style={{ margin: 0 }}>{top3.note ?? 'No suggestion this time.'}</p>
            ) : (
              <>
                <ol>
                  {top3.picks.map((p) => (
                    <li key={p.taskId}><b>{p.title}</b>{p.reason && <span className="muted"> · {p.reason}</span>}</li>
                  ))}
                </ol>
                {top3.note && <div className="muted small">{top3.note}</div>}
              </>
            )}
            <div className="actions">
              {top3.picks.length > 0 && (
                <button className="primary" onClick={async () => { await setTop(top3.picks.map((p) => p.taskId)); setTop3(null); }}>
                  Use these
                </button>
              )}
              <button onClick={() => setTop3(null)}>{top3.picks.length ? 'Keep mine' : 'Close'}</button>
            </div>
          </div>
        )}
        {top.length === 0 && <p className={`empty drop-hint ${dragId !== null ? 'active' : ''}`}>Pick up to three tasks that matter most today. Drag one here, star a task below, or choose from this week's top 5.</p>}
        {top.map((t, i) => (
          <div key={t.id} data-id={t.id} {...sortable('top', i)} className={`sortable ${marker('top', i, top.length)}`}>
          <TaskItem
            task={t}
            context={context}
            draggable
            onRename={(v) => rename(t, v)}
            onStatus={(st) => setStatus(t, st)}
            note={`#${i + 1}`}
            onToggle={(done) => toggle(t, done)}
            star={{ on: true, label: 'Remove from top 3', toggle: () => setTop(day.priorities.filter((id) => id !== t.id)) }}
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
      </div>

      <div className="panel accent-blue" {...listDrop('other', others.length)}>
        <h2>Other Tasks and Activities</h2>
        {others.length === 0 && <p className="empty">No other tasks or activities for this day.</p>}
        {others.map((t, i) => (
          <div key={t.id} data-id={t.id} {...sortable('other', i)} className={`sortable ${marker('other', i, others.length)}`}>
          <TaskItem
            task={t}
            context={context}
            draggable
            onRename={(v) => rename(t, v)}
            onStatus={(st) => setStatus(t, st)}
            onToggle={(done) => toggle(t, done)}
            star={roomInTop ? { on: false, label: 'Add to top 3', toggle: () => setTop([...day.priorities, t.id]) } : undefined}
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
          Drag tasks to change their order. Double-click a task to edit it. Plan more from <Link to="/week">this week</Link> or the <Link to="/backlog">month backlog</Link>.
        </p>
      </div>

      <TodayRoutines date={date} />

      <QuickBrainDump />
    </section>
  );
}
