import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formatDate, formatNumber, todayIso, type GoalDetail, type LifeArea, type Task } from '../../api';
import ProgressBar from '../../components/ProgressBar';
import GoalForm from './GoalForm';
import MilestoneList from './MilestoneList';
import ProgressLog from './ProgressLog';

type Mode = 'view' | 'edit' | 'abandon' | 'delete';

export default function GoalDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [goal, setGoal] = useState<GoalDetail | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [mode, setMode] = useState<Mode>('view');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(
    (g: GoalDetail) => api.tasksForMilestones(g.milestones.map((m) => m.id)).then(setTasks),
    [],
  );

  const show = useCallback(
    (g: GoalDetail) => {
      setGoal(g);
      setError(null);
      return loadTasks(g);
    },
    [loadTasks],
  );

  const reload = useCallback(() => api.goal(id).then(show).catch((e: Error) => setError(e.message)), [id, show]);

  useEffect(() => {
    api.lifeAreas().then(setAreas).catch(() => undefined);
    reload();
  }, [reload]);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!goal) {
    return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;
  }

  const s = goal.summary;
  const area = areas.find((a) => a.id === s.lifeAreaId);
  const allMilestonesDone = goal.milestones.length > 0 && goal.milestones.every((m) => m.done);

  return (
    <section>
      <Link to={`/goals?year=${s.year}`} className="back">‹ {s.year} Annual Goals</Link>

      {mode === 'edit' ? (
        <GoalForm
          areas={areas}
          initial={{
            lifeAreaId: s.lifeAreaId, year: s.year, title: s.title, description: goal.description ?? '',
            metricUnit: s.metricUnit ?? '', startValue: s.startValue, targetValue: s.targetValue, deadline: s.deadline,
            progressBy: s.progressBy, source: s.source, sourceRoutineId: s.sourceRoutineId,
          }}
          submitLabel="Save changes"
          onCancel={() => setMode('view')}
          onSubmit={async (input, milestones) => {
            await api.updateGoal(id, input);
            await api.addMilestones(id, milestones);
            await show(await api.goal(id));
            setMode('view');
          }}
        />
      ) : (
        <header className="goal-head">
          <div className="muted small">
            {area && <><span className="dot" style={{ background: area.color }} />{area.name}</>}
            {s.deadline && <> · by {formatDate(s.deadline)}</>}
          </div>
          <h1 title="Double-click to edit" onDoubleClick={() => setMode('edit')}>
            {s.title}
            {s.status === 'DONE' && <span className="badge done">Done {formatDate(s.statusDate)}</span>}
            {s.status === 'ABANDONED' && <span className="badge abandoned">Abandoned {formatDate(s.statusDate)}</span>}
          </h1>
          {s.status === 'ABANDONED' && s.abandonReason && <p className="muted">Reason: {s.abandonReason}</p>}
          {goal.description && <p className="description">{goal.description}</p>}

          {s.targetValue !== null && (
            <div className="goal-progress">
              <ProgressBar percent={s.percent} color={area?.color} label="Goal progress" />
              <div className="goal-numbers">
                <span>
                  <strong>{formatNumber(s.currentValue)}</strong> of {formatNumber(s.targetValue)} {s.metricUnit ?? ''}
                  {s.startValue !== 0 && <span className="muted"> (started at {formatNumber(s.startValue)})</span>}
                </span>
                <strong>{s.percent ?? 0}%</strong>
              </div>
            </div>
          )}

          <div className="actions">
            <button onClick={() => setMode('edit')}>Edit</button>
            {s.status === 'ACTIVE' && (
              <button className={allMilestonesDone ? 'primary' : ''} onClick={() => run(async () => show(await api.completeGoal(id)))}>
                Mark Goal Done
              </button>
            )}
            {s.status === 'ACTIVE' && <button onClick={() => setMode('abandon')}>Abandon…</button>}
            {s.status !== 'ACTIVE' && <button onClick={() => run(async () => show(await api.reopenGoal(id)))}>Reopen</button>}
            <button className="danger-link" onClick={() => setMode('delete')}>Delete</button>
          </div>
          {allMilestonesDone && s.status === 'ACTIVE' && (
            <p className="hint">All milestones are done. Mark the goal done when you're ready.</p>
          )}

          {mode === 'abandon' && (
            <form
              className="card inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await show(await api.abandonGoal(id, reason));
                  setMode('view');
                  setReason('');
                });
              }}
            >
              <label>
                Why are you letting this goal go? It stays in your yearly review with this note.
                <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Priorities changed after the job move" />
              </label>
              <div className="actions">
                <button className="primary" type="submit" disabled={!reason.trim()}>Abandon Goal</button>
                <button type="button" onClick={() => setMode('view')}>Cancel</button>
              </div>
            </form>
          )}

          {mode === 'delete' && (
            <div className="card inline-form danger">
              <p>
                Delete this goal with its milestones, tasks and progress history? This can't be undone.
                If you just stopped pursuing it, <b>Abandon</b> keeps it in your reviews.
              </p>
              <div className="actions">
                <button className="danger" onClick={() => run(async () => { await api.deleteGoal(id); navigate(`/goals?year=${s.year}`); })}>
                  Delete Permanently
                </button>
                <button onClick={() => setMode('view')}>Cancel</button>
              </div>
            </div>
          )}
        </header>
      )}

      {error && <div className="card error">{error}</div>}

      <MilestoneList
        goal={goal}
        tasks={tasks}
        defaultMonth={s.year > Number(todayIso().slice(0, 4)) ? `${s.year}-01` : todayIso().slice(0, 7)}
        lifeAreaId={s.lifeAreaId}
        onChanged={reload}
        onError={setError}
      />

      {s.targetValue !== null && (
        <ProgressLog goal={goal} onChanged={(g) => show(g)} onError={setError} />
      )}
    </section>
  );
}
