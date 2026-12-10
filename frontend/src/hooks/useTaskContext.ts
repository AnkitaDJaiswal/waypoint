import { useEffect, useState } from 'react';
import { api, type LifeArea, type MilestoneContext, type Task } from '../api';

export type TaskContext = {
  areaColor: (task: Task) => string | undefined;
  areaName: (task: Task) => string | undefined;
  goalTitle: (task: Task) => string | undefined;
  goalId: (task: Task) => number | undefined;
};

/** Looks up each task's life area colour and goal title, so lists can show where a task comes from. */
export function useTaskContext(tasks: Task[]): TaskContext {
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [milestones, setMilestones] = useState<Record<number, MilestoneContext>>({});
  const ids = [...new Set(tasks.map((t) => t.milestoneId).filter((id): id is number => id !== null))].sort((a, b) => a - b);
  const key = ids.join(',');

  useEffect(() => {
    api.lifeAreas().then(setAreas).catch(() => undefined);
  }, []);

  useEffect(() => {
    const missing = ids.filter((id) => !milestones[id]);
    if (missing.length === 0) return;
    api
      .milestoneContext(missing)
      .then((list) => setMilestones((m) => ({ ...m, ...Object.fromEntries(list.map((c) => [c.milestoneId, c])) })))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const area = (t: Task) => {
    const areaId = t.lifeAreaId ?? (t.milestoneId ? milestones[t.milestoneId]?.lifeAreaId : undefined);
    return areas.find((a) => a.id === areaId);
  };
  return {
    areaColor: (t) => area(t)?.color,
    areaName: (t) => area(t)?.name,
    goalTitle: (t) => (t.milestoneId ? milestones[t.milestoneId]?.goalTitle : undefined),
    goalId: (t) => (t.milestoneId ? milestones[t.milestoneId]?.goalId : undefined),
  };
}
