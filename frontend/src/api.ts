// Small typed wrapper around the Waypoint server's /api endpoints.

export type LifeArea = { id: number; name: string; color: string; sortOrder: number; archived: boolean };

export type GoalStatus = 'ACTIVE' | 'DONE' | 'ABANDONED';

export type GoalSummary = {
  id: number;
  lifeAreaId: number;
  year: number;
  title: string;
  metricUnit: string | null;
  startValue: number;
  targetValue: number | null;
  currentValue: number;
  percent: number | null;
  deadline: string | null;
  status: GoalStatus;
  statusDate: string | null;
  abandonReason: string | null;
  milestonesDone: number;
  milestonesTotal: number;
};

export type Milestone = { id: number; title: string; targetDate: string | null; sortOrder: number; done: boolean; doneDate: string | null };

export type ProgressEntry = { id: number; date: string; kind: 'ADD' | 'SET'; amount: number; note: string | null; totalAfter: number };

export type GoalDetail = { summary: GoalSummary; description: string | null; milestones: Milestone[]; progress: ProgressEntry[] };

export type GoalInput = {
  lifeAreaId: number;
  year: number;
  title: string;
  description: string;
  metricUnit: string;
  startValue: number | null;
  targetValue: number | null;
  deadline: string | null;
};

export type TaskStatus = 'OPEN' | 'DONE' | 'DROPPED';
export type Task = {
  id: number;
  title: string;
  notes: string | null;
  status: TaskStatus;
  milestoneId: number | null;
  lifeAreaId: number | null;
  backlogMonth: string | null;
  plannedDate: string | null;
  doneDate: string | null;
};

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Something went wrong (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      /* keep the default message */
    }
    throw new Error(message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const api = {
  lifeAreas: () => call<LifeArea[]>('GET', '/api/life-areas'),
  createLifeArea: (name: string, color: string) => call<LifeArea>('POST', '/api/life-areas', { name, color }),
  updateLifeArea: (id: number, patch: Partial<Pick<LifeArea, 'name' | 'color' | 'archived'>>) =>
    call<LifeArea>('PATCH', `/api/life-areas/${id}`, patch),
  moveLifeArea: (id: number, direction: number) => call<LifeArea[]>('POST', `/api/life-areas/${id}/move?direction=${direction}`),
  deleteLifeArea: (id: number) => call<void>('DELETE', `/api/life-areas/${id}`),

  goals: (year: number) => call<GoalSummary[]>('GET', `/api/goals?year=${year}`),
  goalYears: () => call<number[]>('GET', '/api/goals/years'),
  goal: (id: number) => call<GoalDetail>('GET', `/api/goals/${id}`),
  createGoal: (input: GoalInput) => call<GoalDetail>('POST', '/api/goals', input),
  updateGoal: (id: number, input: GoalInput) => call<GoalDetail>('PUT', `/api/goals/${id}`, input),
  completeGoal: (id: number) => call<GoalDetail>('POST', `/api/goals/${id}/complete`),
  abandonGoal: (id: number, reason: string) => call<GoalDetail>('POST', `/api/goals/${id}/abandon`, { reason }),
  reopenGoal: (id: number) => call<GoalDetail>('POST', `/api/goals/${id}/reopen`),
  deleteGoal: (id: number) => call<void>('DELETE', `/api/goals/${id}`),

  addMilestone: (goalId: number, title: string, targetDate: string | null) =>
    call<Milestone>('POST', `/api/goals/${goalId}/milestones`, { title, targetDate }),
  updateMilestone: (id: number, title: string, targetDate: string | null) =>
    call<Milestone>('PUT', `/api/milestones/${id}`, { title, targetDate }),
  setMilestoneDone: (id: number, done: boolean) => call<Milestone>('POST', `/api/milestones/${id}/done`, { done }),
  moveMilestone: (id: number, direction: number) => call<void>('POST', `/api/milestones/${id}/move?direction=${direction}`),
  deleteMilestone: (id: number) => call<void>('DELETE', `/api/milestones/${id}`),

  logProgress: (goalId: number, entry: { date: string; kind: 'ADD' | 'SET'; amount: number; note: string }) =>
    call<GoalDetail>('POST', `/api/goals/${goalId}/progress`, entry),
  deleteProgress: (id: number) => call<GoalDetail>('DELETE', `/api/progress/${id}`),

  tasksForMilestones: (ids: number[]) =>
    ids.length === 0 ? Promise.resolve([] as Task[]) : call<Task[]>('GET', `/api/tasks?milestoneIds=${ids.join(',')}`),
  createTask: (task: { title: string; milestoneId?: number; lifeAreaId?: number; backlogMonth?: string | null }) =>
    call<Task>('POST', '/api/tasks', task),
  updateTask: (id: number, patch: { title?: string; status?: TaskStatus; backlogMonth?: string }) =>
    call<Task>('PATCH', `/api/tasks/${id}`, patch),
  deleteTask: (id: number) => call<void>('DELETE', `/api/tasks/${id}`),
};

// --- formatting helpers ---

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-06-30" -> "30 Jun 2027". Works on the date text directly so it never shifts a day. */
export function formatDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatMonth(ym: string | null): string {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function formatNumber(n: number | null): string {
  if (n === null || n === undefined) return '';
  return Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
