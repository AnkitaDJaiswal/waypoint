import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, formatDate, formatNumber, type GoalSummary, type LifeArea } from '../../api';
import ProgressBar from '../../components/ProgressBar';
import GoalForm from './GoalForm';

const STATUS_LABEL = { ACTIVE: '', DONE: 'Done', ABANDONED: 'Abandoned' } as const;

export default function GoalsPage() {
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year')) || new Date().getFullYear();
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [goals, setGoals] = useState<GoalSummary[] | null>(null);
  const [adding, setAdding] = useState<number | null>(null); // life area id for the new goal
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = useCallback(() => {
    Promise.all([api.lifeAreas(), api.goals(year)])
      .then(([a, g]) => {
        setAreas(a);
        setGoals(g);
      })
      .catch((e: Error) => setError(e.message));
  }, [year]);

  useEffect(load, [load]);

  const setYear = (y: number) => setParams({ year: String(y) });
  const visibleAreas = areas.filter((a) => !a.archived || goals?.some((g) => g.lifeAreaId === a.id));
  const active = goals?.filter((g) => g.status === 'ACTIVE').length ?? 0;
  const done = goals?.filter((g) => g.status === 'DONE').length ?? 0;

  return (
    <section>
      <header className="page-head">
        <div>
          <h1>Annual Goals</h1>
          <p className="muted">
            {goals === null ? 'Loading…' : `${goals.length} goals in ${year}: ${active} active, ${done} done`}
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Year">
          <button onClick={() => setYear(year - 1)} aria-label="Previous year">‹</button>
          <strong>{year}</strong>
          <button onClick={() => setYear(year + 1)} aria-label="Next year">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      {visibleAreas.map((area) => {
        const areaGoals = goals?.filter((g) => g.lifeAreaId === area.id) ?? [];
        return (
          <div key={area.id} className="area-block">
            <div className="area-head">
              <h2><span className="dot" style={{ background: area.color }} />{area.name}</h2>
              {adding !== area.id && !area.archived && (
                <button className="link-button" onClick={() => setAdding(area.id)}>+ Add Goal</button>
              )}
            </div>

            {adding === area.id && (
              <GoalForm
                areas={areas}
                initial={{ lifeAreaId: area.id, year, title: '', description: '', metricUnit: '', startValue: 0, targetValue: null, deadline: `${year}-12-31` }}
                submitLabel="Create goal"
                onCancel={() => setAdding(null)}
                onSubmit={async (input, milestones) => {
                  const created = await api.createGoal(input);
                  await api.addMilestones(created.summary.id, milestones);
                  navigate(`/goals/${created.summary.id}`);
                }}
              />
            )}

            {areaGoals.length === 0 && adding !== area.id && <p className="empty">No goals yet.</p>}

            <div className="goal-grid">
              {areaGoals.map((g) => (
                <Link key={g.id} to={`/goals/${g.id}`} className={`goal-card status-${g.status.toLowerCase()}`}>
                  <div className="goal-card-top">
                    <span className="goal-title">{g.title}</span>
                    {STATUS_LABEL[g.status] && <span className={`badge ${g.status.toLowerCase()}`}>{STATUS_LABEL[g.status]}</span>}
                  </div>
                  {g.targetValue !== null && (
                    <>
                      <ProgressBar percent={g.percent} color={area.color} label={`${g.title} progress`} />
                      <div className="goal-numbers">
                        <span>{formatNumber(g.currentValue)} / {formatNumber(g.targetValue)} {g.metricUnit ?? ''}</span>
                        <span>{g.percent ?? 0}%</span>
                      </div>
                    </>
                  )}
                  <div className="goal-meta">
                    {g.milestonesTotal > 0 && <span>{g.milestonesDone}/{g.milestonesTotal} milestones</span>}
                    {g.deadline && <span>by {formatDate(g.deadline)}</span>}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
