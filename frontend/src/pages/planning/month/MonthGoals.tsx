import { useEffect, useRef, useState } from 'react';
import { api, formatMonthLong, weekName, type MonthGoal, type OpenAnnualGoal, type Task } from '../../../api';
import { toast } from '../../../components/Toast';
import { placeAt, useSortable } from '../../../hooks/useSortable';
import EditableText from '../../../components/EditableText';

const LIMIT = 3;
const UNDO_MS = 6000;

/** Where a step is now: still in the backlog, or the week it is planned into. */
const whereIs = (t: Task) => (t.plannedWeek ? weekName(t.plannedWeek) : 'Backlog');

/**
 * "Top 3 Goals This Month". A goal is either your own (with its own steps) or a milestone of an annual goal
 * (its tasks are the steps, shared with the Annual Goals page). Click a goal to see and add its steps.
 */
export default function MonthGoals({ month, goals, onChanged }: { month: string; goals: MonthGoal[]; onChanged: () => void }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [adding, setAdding] = useState<'own' | 'annual' | null>(null);
  const [title, setTitle] = useState('');
  const [step, setStep] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [annual, setAnnual] = useState<OpenAnnualGoal[] | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [notYet, setNotYet] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef(new Map<number, number>());

  useEffect(() => {
    if (adding === 'annual') api.openMilestones(Number(month.slice(0, 4))).then(setAnnual).catch(() => setAnnual([]));
  }, [adding, month]);
  // When the page closes during the undo time, finish the removals
  useEffect(() => () => timers.current.forEach((timer, id) => { clearTimeout(timer); api.removeMonthGoal(id).catch(() => undefined); }), []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    onChanged();
  };

  const shown = goals.filter((g) => !hidden.includes(g.id));
  const doneSteps = shown.reduce((n, g) => n + g.done, 0);
  const allSteps = shown.reduce((n, g) => n + g.total, 0);
  const full = shown.length >= LIMIT;
  const monthName = formatMonthLong(month).split(' ')[0];
  const linkedIds = shown.map((g) => g.milestoneId).filter((id) => id !== null);

  const goalSort = useSortable<'goals'>((id, _list, index) =>
    run(() => api.orderMonthGoals(month, placeAt(shown.map((g) => g.id), id, index))));
  const stepSort = useSortable<string>((id, list, index) => {
    const goal = shown.find((g) => String(g.id) === list);
    if (goal) run(() => api.orderGoalSteps(goal.id, placeAt(goal.steps.map((s) => s.id), id, index)));
  });

  const remove = (g: MonthGoal) => {
    setHidden((h) => [...h, g.id]);
    timers.current.set(g.id, window.setTimeout(() => {
      timers.current.delete(g.id);
      run(() => api.removeMonthGoal(g.id)).finally(() => setHidden((h) => h.filter((x) => x !== g.id)));
    }, UNDO_MS));
    toast(g.milestoneId ? `Took “${g.title}” and its tasks off ${monthName}. They stay on the Annual Goals page` : `Removed “${g.title}”`, {
      ms: UNDO_MS,
      undo: () => {
        clearTimeout(timers.current.get(g.id));
        timers.current.delete(g.id);
        setHidden((h) => h.filter((x) => x !== g.id));
      },
    });
  };

  const addOwn = () => {
    if (!title.trim()) return;
    run(async () => {
      await api.addMonthGoal(month, { title });
      setTitle('');
      setAdding(null);
    });
  };

  return (
    <div className="panel accent-blue month-goals">
      <h2 className="card-title">
        Top 3 Goals This Month
        {allSteps > 0 && <span className="card-count">{doneSteps} of {allSteps} tasks done</span>}
      </h2>
      {error && <p className="error-text small">{error}</p>}
      {shown.length === 0 && (
        <p className="empty">Write up to three goals for {monthName}, or pick a milestone from an annual goal. Its tasks go into the Backlog Tasks List.</p>
      )}
      <div {...goalSort.area('goals', shown.length)}>
        {shown.map((g, i) => {
          const percent = g.total ? Math.round((g.done * 100) / g.total) : 0;
          const open = openId === g.id;
          const allDone = g.total > 0 && g.done === g.total;
          const askMilestone = allDone && g.milestoneId !== null && !g.milestoneDone && !notYet.includes(g.id);
          return (
            <div key={g.id} className={`sortable ${goalSort.marker('goals', i, shown.length)}`} {...goalSort.item(g.id, 'goals', i)}>
              <div
                className={`month-goal ${open ? 'open' : ''}`}
                draggable={editing !== g.id}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', g.title); }}
                onClick={() => editing !== g.id && setOpenId(open ? null : g.id)}
                title={g.annualGoalTitle ? `From annual goal: ${g.annualGoalTitle}` : 'Click to see the tasks. Drag to change the order.'}
              >
                <span className="goal-number">{i + 1}</span>
                {editing === g.id ? (
                  <form className="month-goal-edit" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => { await api.renameMonthGoal(g.id, editText); setEditing(null); });
                  }}>
                    <input autoFocus value={editText} maxLength={200} onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }} aria-label="Goal" />
                    <button type="submit" className="primary">Save</button>
                  </form>
                ) : (
                  <span className="month-goal-title" title={g.milestoneId === null ? 'Double-click to edit' : undefined}
                    onDoubleClick={g.milestoneId === null ? () => { setEditText(g.title); setEditing(g.id); } : undefined}>
                    {g.title}
                    {g.milestoneId !== null && <span className="link-mark" aria-label={`From annual goal: ${g.annualGoalTitle}`}> 🔗</span>}
                  </span>
                )}
                <span className="quick-tools" onClick={(e) => e.stopPropagation()}>
                  {g.milestoneId === null && (
                    <button type="button" title="Edit this goal" aria-label={`Edit ${g.title}`} onClick={() => { setEditText(g.title); setEditing(g.id); }}>✎</button>
                  )}
                  <button type="button" className="danger" title={g.milestoneId ? 'Take off this month (its tasks stay on the Annual Goals page)' : 'Remove this goal'}
                    aria-label={`Remove ${g.title}`} onClick={() => remove(g)}>🗑</button>
                </span>
                {allDone ? <span className="all-done">✓ Done</span>
                  : <span className="card-count">{g.done} of {g.total} {g.total === 1 ? 'task' : 'tasks'} · {percent}%</span>}
                <span className="mini-bar" aria-hidden><i style={{ width: `${percent}%` }} /></span>
                <span className="week-arrow" aria-hidden>{open ? '▾' : '▸'}</span>
              </div>
              {askMilestone && (
                <div className="milestone-ask">
                  Every task is done. Mark the milestone “{g.title}” as done on the Annual Goals page?
                  <button type="button" className="primary" onClick={() => run(() => api.setMilestoneDone(g.milestoneId!, true))}>Yes, Mark Done</button>
                  <button type="button" className="link-button" onClick={() => setNotYet((n) => [...n, g.id])}>Not Yet</button>
                </div>
              )}
              {open && (
                <div className="goal-steps" {...stepSort.area(String(g.id), g.steps.length)}>
                  {g.steps.length === 0 && <p className="empty small">No tasks yet. Add the first one below.</p>}
                  {g.steps.map((s, j) => (
                    <div key={s.id} className={`goal-step sortable ${s.status === 'DONE' ? 'is-done' : ''} ${stepSort.marker(String(g.id), j, g.steps.length)}`}
                      draggable {...stepSort.item(s.id, String(g.id), j)}
                      onDragStart={(e) => {
                        // A step is a task: it can also be dropped onto a week to plan it there
                        e.stopPropagation();
                        e.dataTransfer.setData('text/task-id', String(s.id));
                        stepSort.startDrag(s.id);
                      }}
                      title="Drag to change the order, or onto a week to plan it">
                      <span className="step-number">{j + 1}.</span>
                      <input type="checkbox" checked={s.status === 'DONE'} aria-label={`Done: ${s.title}`}
                        onChange={(e) => run(() => api.updateTask(s.id, { status: e.target.checked ? 'DONE' : 'OPEN' }))} />
                      <EditableText text={s.title} label="Task title" onSave={(title) => run(() => api.updateTask(s.id, { title }))} />
                      <span className="muted small">{whereIs(s)}</span>
                    </div>
                  ))}
                  <form className="add-row compact" onSubmit={(e) => {
                    e.preventDefault();
                    if (!step.trim()) return;
                    run(async () => { await api.addGoalStep(g.id, step); setStep(''); });
                  }}>
                    <input placeholder="Add the next task for this goal" value={step} onChange={(e) => setStep(e.target.value)} aria-label="Next task" />
                    <button type="submit">Add Task</button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {adding === 'own' && (
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); addOwn(); }}>
          <input autoFocus maxLength={200} placeholder="A SMART goal, e.g. Do 10 system design questions by 31 Dec" value={title}
            onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setAdding(null); }} aria-label="New goal" />
          <button type="submit" className="primary">Add Goal</button>
          <button type="button" className="link-button" onClick={() => setAdding(null)}>Cancel</button>
        </form>
      )}
      {adding === 'annual' && (
        <div className="annual-pick">
          {annual === null && <p className="muted small">Loading…</p>}
          {annual?.length === 0 && <p className="empty small">No unfinished milestones in this year's annual goals.</p>}
          {annual?.map((a) => (
            <div key={a.id} className="annual-pick-goal">
              <div className="muted small">{a.title}</div>
              {a.openMilestones.map((m) => (
                <button key={m.id} type="button" className="picker-item" disabled={linkedIds.includes(m.id)}
                  title={linkedIds.includes(m.id) ? 'Already one of this month’s goals' : `Make “${m.title}” a goal for ${monthName}`}
                  onClick={() => run(async () => { await api.addMonthGoal(month, { milestoneId: m.id }); setAdding(null); })}>
                  🔗 {m.title}
                </button>
              ))}
            </div>
          ))}
          <button type="button" className="link-button" onClick={() => setAdding(null)}>Cancel</button>
        </div>
      )}
      {adding === null && (
        <div className="month-goal-buttons">
          <button type="button" disabled={full} title={full ? 'A month has at most 3 goals' : 'Write your own goal for this month'} onClick={() => setAdding('own')}>+ Write a Goal</button>
          <button type="button" disabled={full} title={full ? 'A month has at most 3 goals' : 'Pick a milestone of one of your annual goals'} onClick={() => setAdding('annual')}>+ From an Annual Goal</button>
        </div>
      )}
    </div>
  );
}
