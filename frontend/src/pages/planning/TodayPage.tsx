import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addDays, aiApi, api, formatDate, formatLongDate, isActive, todayIso, type DayView, type Task, type Top3Suggestion } from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';
import StatusProgress from '../../components/StatusProgress';
import { useSortable } from '../../hooks/useSortable';
import { deleteTasks, moveToNextDay, useVisibleTasks } from '../../hooks/taskActions';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { useTaskContext } from '../../hooks/useTaskContext';
import QuickBrainDump from './QuickBrainDump';
import TodayRoutines from './TodayRoutines';
import DateJump from './DateJump';
import DayRating from './DayRating';
import DayNote from './DayNote';
import AppStreak from './AppStreak';

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? todayIso();
  const [day, setDay] = useState<DayView | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const aiReady = useAiReady();
  const [top3, setTop3] = useState<Top3Suggestion | null>(null);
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
  const others = visible(day.tasks.filter((t) => !day.priorities.includes(t.id)));
  const roomInTop = top.length < 3;
  const topTitle = day.today ? "Today's Top 3 Priorities" : `Top 3 Priorities for ${formatDate(date)}`;
  const rate = (stars: number | null) => {
    setDay({ ...day, rating: stars });
    run(() => api.rateDay(date, stars));
  };
  const candidates = day.weekPriorities.filter((t) => !day.priorities.includes(t.id) && isActive(t.status));

  const setTop = (ids: number[]) => run(() => api.setDayPriorities(date, ids));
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
    { label: 'Move to Next Day', run: () => run(() => api.moveTask(t.id, { to: 'DAY', date: addDays(date, 1) })) },
    { label: 'Keep in This Week, No Day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) },
    { label: 'Back to Month Backlog', run: () => run(() => api.moveTask(t.id, { to: 'BACKLOG' })) },
    { label: 'Drop This Task', danger: true, run: () => run(() => api.updateTask(t.id, { status: 'DROPPED' })) },
  ];

  return (
    <section className="wide">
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
      {/* Left and right cards in pairs, so each pair is the same height */}
      <div className="today-grid">
      <div className="panel accent-amber" {...sort.area('top', top.length)}>
        <div className="panel-head">
          <h2>{topTitle}</h2>
          {aiReady && !top3 && (
            <AiButton
              label={top.length ? 'Suggest a Different Top 3' : 'Suggest My Top 3'}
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
                  Use These
                </button>
              )}
              <button onClick={() => setTop3(null)}>{top3.picks.length ? 'Keep Mine' : 'Close'}</button>
            </div>
          </div>
        )}
        {top.length === 0 && <p className={`empty drop-hint ${sort.dragId !== null ? 'active' : ''}`}>Pick up to three tasks that matter most{day.today ? ' today' : ''}. Drag one here, star a task below, or choose from this week's top 5.</p>}
        {top.map((t, i) => (
          <div key={t.id} {...sort.item(t.id, 'top', i)} className={`sortable ${sort.marker('top', i, top.length)}`}>
          <TaskItem
            task={t}
            context={context}
            draggable
            onRename={(v) => rename(t, v)}
            onStatus={(st) => setStatus(t, st)}
            {...quick(t)}
            note={`#${i + 1}`}
            onToggle={(done) => toggle(t, done)}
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
      </div>
      {date <= todayIso() ? (
        <DayRating stars={day.rating} isToday={day.today} onRate={rate}>
          <DayNote date={date} note={day.note} isToday={day.today} onSave={(text) => run(() => api.noteDay(date, text))} />
        </DayRating>
      ) : (
        <div className="panel accent-gold day-rating">
          <h2 className="day-rating-question">How will this day go?</h2>
          <p className="empty">You can rate this day once it has started.</p>
        </div>
      )}

      <div className="panel accent-blue" {...sort.area('other', others.length)}>
        <h2>Other Tasks and Activities</h2>
        {others.length === 0 && <p className="empty">No other tasks or activities for this day.</p>}
        {others.map((t, i) => (
          <div key={t.id} {...sort.item(t.id, 'other', i)} className={`sortable ${sort.marker('other', i, others.length)}`}>
          <TaskItem
            task={t}
            context={context}
            draggable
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
          Drag tasks to change their order. Double-click a task to edit it. Plan more from <Link to="/week">this week</Link> or the <Link to="/backlog">month backlog</Link>.
          Unfinished top 3 tasks from earlier days wait on the <Link to="/week">Week page</Link>.
        </p>
      </div>
      <div className="panel accent-teal progress-card">
        <h2>{day.today ? "Today's Progress" : 'Progress'}</h2>
        {day.tasks.length === 0 ? (
          <p className="empty">Nothing planned yet. Progress shows here once you add tasks.</p>
        ) : (
          <>
            <StatusProgress tasks={top} label={day.today ? "Today's Top 3 Priorities" : 'Top 3 Priorities'} tone="teal" />
            <StatusProgress tasks={day.tasks} label={day.today ? "Today's Overall Progress" : 'Overall Progress'} tone="coral" />
          </>
        )}
      </div>

      <TodayRoutines date={date} />
      <QuickBrainDump />
      </div>
    </section>
  );
}
