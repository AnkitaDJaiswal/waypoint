import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, aiApi, api, formatDate, formatLongDate, todayIso, weekdayShort, type DayView, type Task, type Top3Suggestion } from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';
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
  const candidates = day.weekPriorities.filter((t) => !day.priorities.includes(t.id) && t.status === 'OPEN');

  const setTop = (ids: number[]) => run(() => api.setDayPriorities(date, ids));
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

      {day.unfinishedEarlier.length > 0 && (
        <div className="panel attention">
          <h2>Not finished from earlier days</h2>
          <p className="muted small">These stay where they are until you decide. Move each one, send it back to the backlog, or drop it.</p>
          {day.unfinishedEarlier.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              context={context}
              note={`planned ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`}
              onToggle={(done) => toggle(t, done)}
              actions={moves(t, { fromEarlier: true })}
              onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
            />
          ))}
        </div>
      )}

      <div className="panel">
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
        {top.length === 0 && <p className="empty">Pick up to three tasks that matter most today. Star a task below, or choose from this week's top 5.</p>}
        {top.map((t, i) => (
          <TaskItem
            key={t.id}
            task={t}
            context={context}
            note={`#${i + 1}`}
            onToggle={(done) => toggle(t, done)}
            star={{ on: true, label: 'Remove from top 3', toggle: () => setTop(day.priorities.filter((id) => id !== t.id)) }}
            actions={moves(t)}
            onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
          />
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

      <div className="panel">
        <h2>Other tasks</h2>
        {others.length === 0 && <p className="empty">No other tasks for this day.</p>}
        {others.map((t) => (
          <TaskItem
            key={t.id}
            task={t}
            context={context}
            onToggle={(done) => toggle(t, done)}
            star={roomInTop ? { on: false, label: 'Add to top 3', toggle: () => setTop([...day.priorities, t.id]) } : undefined}
            actions={moves(t)}
            onPickDay={(d) => run(() => api.moveTask(t.id, { to: 'DAY', date: d }))}
          />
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
          Plan more from <Link to="/week">this week</Link> or the <Link to="/backlog">month backlog</Link>.
        </p>
      </div>

      <TodayRoutines date={date} />

      <QuickBrainDump />
    </section>
  );
}
