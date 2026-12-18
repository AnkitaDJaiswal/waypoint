import { useState } from 'react';
import { api, formatDate, formatMonth, type GoalDetail, type Task } from '../../api';
import EditableText from '../../components/EditableText';

type Props = {
  goal: GoalDetail;
  tasks: Task[];
  defaultMonth: string;
  lifeAreaId: number;
  onChanged: () => Promise<unknown>;
  onError: (message: string) => void;
};

export default function MilestoneList({ goal, tasks, defaultMonth, lifeAreaId, onChanged, onError }: Props) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [target, setTarget] = useState('');
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [taskTitle, setTaskTitle] = useState<Record<number, string>>({});
  const [taskMonth, setTaskMonth] = useState<Record<number, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };

  const ms = goal.milestones;

  return (
    <div className="panel">
      <h2>Milestones</h2>
      {ms.length === 0 && <p className="empty">Break this goal into 3 to 5 milestones, then add small step tasks under each.</p>}

      <ol className="milestones">
        {ms.map((m, i) => {
          const mTasks = tasks.filter((t) => t.milestoneId === m.id);
          const doneTasks = mTasks.filter((t) => t.status === 'DONE').length;
          const expanded = open[m.id] ?? !m.done;
          return (
            <li key={m.id} className={m.met ? 'is-done' : ''}>
              <div className="milestone-row">
                {m.targetValue === null ? (
                  <input
                    type="checkbox"
                    checked={m.done}
                    aria-label={`Milestone done: ${m.title}`}
                    onChange={(e) => run(() => api.setMilestoneDone(m.id, e.target.checked))}
                  />
                ) : (
                  <input type="checkbox" checked={m.met} disabled aria-label={`Milestone met: ${m.title}`}
                    title="Ticks itself when the goal's number reaches this milestone's target" />
                )}
                <button className="milestone-title" onClick={() => setOpen({ ...open, [m.id]: !expanded })} aria-expanded={expanded}>
                  <EditableText text={m.title} className="" label="Milestone"
                    onSave={(t) => run(() => api.updateMilestone(m.id, t, m.targetDate, m.targetValue))} />
                </button>
                <span className="muted small">
                  {[mTasks.length > 0 ? `${doneTasks}/${mTasks.length} tasks` : '', formatDate(m.targetDate)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <label className="milestone-target" title="The number to reach by this date, counted from the start of the year (empty = tick it by hand)">
                  <span className="muted small">Target</span>
                  <input type="number" step="any" defaultValue={m.targetValue ?? ''} key={`${m.id}-${m.targetValue}`}
                    aria-label={`Target number for ${m.title}`}
                    onBlur={(e) => {
                      const v = e.target.value === '' ? null : Number(e.target.value);
                      if (v !== m.targetValue) run(() => api.updateMilestone(m.id, m.title, m.targetDate, v));
                    }} />
                </label>
                {m.targetValue !== null && (
                  <span className={`credit-chip ${m.met ? 'met' : ''}`} title="Part credit: how much of this milestone's stretch is done">
                    {m.met ? '✓ Met' : `${Math.round(m.credit * 100)}%`}
                  </span>
                )}
                <span className="row-tools">
                  <button aria-label="Move up" disabled={i === 0} onClick={() => run(() => api.moveMilestone(m.id, -1))}>↑</button>
                  <button aria-label="Move down" disabled={i === ms.length - 1} onClick={() => run(() => api.moveMilestone(m.id, 1))}>↓</button>
                  {confirmDelete === m.id ? (
                    <>
                      <button className="danger" onClick={() => run(() => api.deleteMilestone(m.id))}>Delete with {mTasks.length} tasks</button>
                      <button onClick={() => setConfirmDelete(null)}>Keep</button>
                    </>
                  ) : (
                    <button aria-label="Delete milestone" onClick={() => setConfirmDelete(m.id)}>✕</button>
                  )}
                </span>
              </div>

              {expanded && (
                <div className="tasks">
                  {mTasks.map((t) => (
                    <div key={t.id} className={`task-row ${t.status === 'DONE' ? 'is-done' : ''}`}>
                      <input
                        type="checkbox"
                        checked={t.status === 'DONE'}
                        aria-label={`Task done: ${t.title}`}
                        onChange={(e) => run(() => api.updateTask(t.id, { status: e.target.checked ? 'DONE' : 'OPEN' }))}
                      />
                      <EditableText text={t.title} label="Task title" onSave={(title) => run(() => api.updateTask(t.id, { title }))} />
                      {t.planMonth && <span className="chip">In {formatMonth(t.planMonth)}</span>}
                      <button className="row-tools-btn" aria-label="Delete task" onClick={() => run(() => api.deleteTask(t.id))}>✕</button>
                    </div>
                  ))}
                  <form
                    className="add-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = (taskTitle[m.id] ?? '').trim();
                      if (!text) return;
                      run(async () => {
                        await api.createTask({ title: text, milestoneId: m.id, lifeAreaId, planMonth: taskMonth[m.id] ?? defaultMonth });
                        setTaskTitle({ ...taskTitle, [m.id]: '' });
                      });
                    }}
                  >
                    <input
                      placeholder="Add a small step task"
                      value={taskTitle[m.id] ?? ''}
                      onChange={(e) => setTaskTitle({ ...taskTitle, [m.id]: e.target.value })}
                    />
                    <label className="month-pick">
                      Backlog
                      <input
                        type="month"
                        value={taskMonth[m.id] ?? defaultMonth}
                        onChange={(e) => setTaskMonth({ ...taskMonth, [m.id]: e.target.value })}
                      />
                    </label>
                    <button type="submit">Add</button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          run(async () => {
            await api.addMilestone(goal.summary.id, title, date || null, target === '' ? null : Number(target));
            setTitle('');
            setDate('');
            setTarget('');
          });
        }}
      >
        <input placeholder="New milestone, e.g. First 100 km" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Milestone target date" />
        <input type="number" step="any" className="target-input" placeholder="Target (optional)" value={target}
          onChange={(e) => setTarget(e.target.value)} aria-label="Milestone target number"
          title="The number to reach by this date, e.g. 39 workouts by 31 March" />
        <button type="submit">Add Milestone</button>
      </form>
    </div>
  );
}
