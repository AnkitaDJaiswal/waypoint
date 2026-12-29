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
  progressBy: ProgressBy;
  source: GoalSource;
  sourceRoutineId: number | null;
  /** How far through the goal's year today is (0..100). */
  expectedPercent: number;
  pace: Pace | null;
};

/** VALUE = start to target; MILESTONES = each milestone an equal share, with part credit. */
export type ProgressBy = 'VALUE' | 'MILESTONES';
/** Where the goal's number comes from. */
export type GoalSource = 'ENTRIES' | 'ROUTINE' | 'WEIGHT' | 'WAIST' | 'REVIEWS';
export type Pace = 'AHEAD' | 'ON_TRACK' | 'BEHIND';

export type Milestone = {
  id: number; title: string; targetDate: string | null; sortOrder: number; done: boolean; doneDate: string | null;
  /** The number to reach by the date (from the start of the year); null = ticked by hand. */
  targetValue: number | null;
  /** 0..1, part credit. */
  credit: number;
  met: boolean;
};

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
  progressBy?: ProgressBy;
  source?: GoalSource;
  sourceRoutineId?: number | null;
};

export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'DROPPED';

/** Still needs work (to do or in progress). */
export const isActive = (s: TaskStatus) => s === 'OPEN' || s === 'IN_PROGRESS';
/** A planned task, or a small day-to-day activity (laundry, paying a bill) that stays on its day. */
export type TaskKind = 'TASK' | 'ACTIVITY';

export type Task = {
  id: number;
  title: string;
  notes: string | null;
  status: TaskStatus;
  milestoneId: number | null;
  lifeAreaId: number | null;
  planMonth: string | null;
  plannedWeek: string | null;
  plannedDate: string | null;
  doneDate: string | null;
  /** The user's own monthly goal this task is a step of (null for other tasks). */
  monthGoalId: number | null;
  /** TASK = planned work; ACTIVITY = a day-to-day activity that lives only on its day (Today page). */
  kind: TaskKind;
};

export type WeekRef = { week: string; start: string; end: string };
/**
 * One of the month's top 3 goals. Own goals have their own steps; a goal linked to a milestone of an annual
 * goal (milestoneId set) uses that milestone's tasks as its steps.
 */
export type MonthGoal = {
  id: number;
  position: number;
  title: string;
  milestoneId: number | null;
  annualGoalId: number | null;
  annualGoalTitle: string | null;
  milestoneDone: boolean;
  steps: Task[];
  done: number;
  total: number;
  /** done out of total as a whole number, worked out on the server. */
  percent: number;
};
/** What the owner decided about one unfinished task of a week: carried to toWeek, or left in the list (null). */
export type WeekCarry = { taskId: number; fromWeek: string; toWeek: string | null };
/** How many tasks of the Backlog Tasks List have each status. */
export type ListCounts = { all: number; toDo: number; inProgress: number; done: number; cancelled: number; planned: number; active: number };
/** THIS = holds today, PAST = already over, NEXT = the week after this one, LATER = further ahead. */
export type WeekWhen = 'THIS' | 'PAST' | 'NEXT' | 'LATER';
/** One week of the Month Planner, worked out on the server. Task ids point into MonthPlanView.list. */
export type WeekBox = {
  week: string;
  start: string;
  end: string;
  when: WeekWhen;
  topFive: number[];
  others: number[];
  done: number;
  total: number;
  /** Unfinished tasks that have left this week, and where they went (toWeek null = left in the list). */
  carriedAway: { task: Task; toWeek: string | null }[];
};
/** Where a task dropped on a week went: topFiveWasFull says the Top 5 had no room, so it joined Other Tasks. */
export type Placement = { topFiveWasFull: boolean; month: MonthPlanView };
export type WeekSection = 'TOP_FIVE' | 'OTHER';
/** What "+ Add Priority" on Today did with a new task: its number on its month's Backlog Tasks List. */
export type NewPriority = { task: Task; listNumber: number; month: string; day: DayView };
/** The Month Planner page. */
export type MonthPlanView = {
  month: string;
  weeks: WeekRef[];
  /** The month's tasks without cancelled ones (used for progress counts). */
  tasks: Task[];
  /** The numbered Backlog Tasks List: every task in the order it joined, cancelled ones included. */
  list: Task[];
  /** Tasks still open from earlier months (only on this month and later months). */
  fromEarlierMonths: Task[];
  /** This month's tasks still open in a week before this week: the red "not finished" box. */
  notFinishedEarlierWeeks: Task[];
  /** How many tasks of the list have each status, for the Show filter (counted on the server). */
  listCounts: ListCounts;
  /** One box per week: its Top 5, its Other Important Tasks, done count and where unfinished tasks went. */
  weekBoxes: WeekBox[];
  /** The week the week box starts on: this week, or Week 1 in another month. */
  startWeek: string;
  /** Where each week's unfinished tasks went ("Carried to Week 3"). */
  carries: WeekCarry[];
  /** "How was your month?" 1 to 5 stars, or null. */
  rating: number | null;
  note: string | null;
  goals: MonthGoal[];
  /** For each week, its Top 5 priority task ids, first to last (for "Only Top 5 Priorities"). */
  weekTopFive: Record<string, number[]>;
  /** The Month Progress card's numbers, worked out on the server. */
  progress: MonthProgress;
};
/** Month Progress: daysLeft is set only for the current month. */
export type MonthProgress = { done: number; total: number; percent: number; notPlanned: number; daysInMonth: number; daysLeft: number | null };
/** Month at a Glance: every task planned into the month's weeks. */
export type MonthCalendar = { month: string; weeks: WeekRef[]; tasks: Task[] };
export type OpenMilestone = { id: number; title: string; done: boolean; goalId: number; goalTitle: string; lifeAreaId: number };
export type OpenAnnualGoal = { id: number; title: string; lifeAreaId: number; openMilestones: OpenMilestone[] };
/** unfinishedEarlier: top 3 tasks from days before today that weren't finished (on this week and later weeks). */
export type WeekView = {
  week: WeekRef;
  month: string;
  tasks: Task[];
  priorities: number[];
  unfinishedEarlier: Task[];
  /** Other tasks not finished by the end of their own (earlier) week: still pending until moved or done. */
  pendingFromEarlierWeeks: Task[];
};
/** A task with the number it carries on a list ("14. Mock interview"). */
export type NumberedTask = { number: number; task: Task };
/** How the Month Backlog is cut into columns. */
export type BacklogSort = 'LIST' | 'STATUS' | 'WEEK';
/** One column of the Month Backlog: a status, a week, "Not Planned Yet", or the whole list. */
export type BacklogColumn = { key: string; title: string; subtitle: string; tasks: NumberedTask[] };
/** The Month Backlog tab's list, cut into columns by the server. Numbers are the tasks' list numbers. */
export type BacklogBoard = { month: string; sort: BacklogSort; columns: BacklogColumn[] };
/** One day of the Week Planning tab, with its tasks ready for each choice of the Days filter. */
export type WeekPlanDay = { date: string; today: boolean; all: Task[]; weekTopFive: Task[]; dayTopThree: Task[] };
/** The Week Planning tab for one week, worked out by the server. */
export type WeekPlanView = {
  box: WeekBox;
  month: string;
  topFive: Task[];
  /** Other Important Tasks, numbered 1, 2, 3 in day order. */
  others: NumberedTask[];
  days: WeekPlanDay[];
  /** Unfinished tasks of the week with no day yet. */
  noDay: number;
  /** What "Pick From Backlog" offers: list tasks in no week yet that still need work, with their list numbers. */
  pickable: NumberedTask[];
  /** This month's tasks still open in an earlier week (only on this week): the red carry line. */
  notFinishedEarlier: Task[];
  unfinishedTopThree: Task[];
  pendingFromEarlierWeeks: Task[];
};
export type DayView = {
  date: string;
  week: string;
  today: boolean;
  tasks: Task[];
  priorities: number[];
  weekPriorities: Task[];
  /** "How was your day?" 1 to 5 stars, or null when not rated yet. */
  rating: number | null;
  /** The optional one line about the day. */
  note: string | null;
  /** This week's other tasks from earlier days that aren't done yet, offered to carry forward to this day. */
  carryForward: Task[];
  /** Each task's number on its month's Backlog Tasks List ("Task 12 in December's list"). */
  listNumbers: Record<number, number>;
};
/** Days in a row on which anything was added or changed in the app. */
/** What Undo and Redo would do next. */
export type HistoryState = { canUndo: boolean; undoLabel: string | null; canRedo: boolean; redoLabel: string | null };
export type Streak = { current: number; best: number; activeToday: boolean };
export type MilestoneContext = { milestoneId: number; milestoneTitle: string; goalId: number; goalTitle: string; lifeAreaId: number };

export type Move =
  | { to: 'WEEK'; week: string }
  | { to: 'DAY'; date: string }
  | { to: 'UNPLAN_DAY' }
  | { to: 'BACKLOG' }
  | { to: 'MONTH'; month: string };

export type EntryStatus = 'NEW' | 'TASK' | 'GOAL' | 'NOTE' | 'DISMISSED';
export type BrainDumpEntry = {
  id: number;
  text: string;
  createdAt: string;
  status: EntryStatus;
  taskId: number | null;
  goalId: number | null;
  resolvedOn: string | null;
};

/** Answers the screens' orders. On the Mac that is the Java server; in the iPhone app it is the phone itself. */
type Server = <T>(method: string, url: string, body?: unknown) => Promise<T>;
let server: Server = askMac;

/** In plain words: tells every screen to ask someone else than the Mac (used once, when the iPhone app starts). */
export function answerWith(other: Server) {
  server = other;
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const answer = await server<T>(method, url, body);
  // Any successful change counts towards the "days in a row" streak
  if (method !== 'GET' && !url.startsWith('/api/phone-sync')) window.dispatchEvent(new Event('app-activity'));
  return answer;
}

async function askMac<T>(method: string, url: string, body?: unknown): Promise<T> {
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

// --- Today's Health (water, wake and sleep times, calories, protein, steps, weekly weight) ---
export type HealthItem = 'WATER' | 'WAKE' | 'SLEEP' | 'CALORIES' | 'PROTEIN' | 'STEPS' | 'WEIGHT';
/** One day's numbers. Anything but water may be empty (null) until typed. Times are "HH:mm". */
export type HealthLog = {
  water: number;
  wake: string | null;
  sleep: string | null;
  calories: number | null;
  protein: number | null;
  steps: number | null;
  weight: number | null;
};
export type HealthTargets = {
  waterGlasses: number;
  glassMl: number;
  wakeBy: string;
  sleepBy: string;
  caloriesMax: number;
  proteinMin: number;
  stepsMin: number;
  weighInDay: Weekday;
  goalWeight: number | null;
  hidden: HealthItem[];
};
/** The day as the server sees it: the server decides which goals are met, so every screen agrees. */
export type HealthDay = {
  day: string;
  log: HealthLog;
  targets: HealthTargets;
  met: { water: boolean; wake: boolean; sleep: boolean; calories: boolean; protein: boolean; steps: boolean };
  lastWeight: { day: string; kg: number } | null;
  weighInDay: boolean;
};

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

  addMilestone: (goalId: number, title: string, targetDate: string | null, targetValue: number | null = null) =>
    call<Milestone>('POST', `/api/goals/${goalId}/milestones`, { title, targetDate, targetValue }),
  /** Pass the milestone's targetValue too, or it is cleared. */
  updateMilestone: (id: number, title: string, targetDate: string | null, targetValue: number | null) =>
    call<Milestone>('PUT', `/api/milestones/${id}`, { title, targetDate, targetValue }),
  setMilestoneDone: (id: number, done: boolean) => call<Milestone>('POST', `/api/milestones/${id}/done`, { done }),
  moveMilestone: (id: number, direction: number) => call<void>('POST', `/api/milestones/${id}/move?direction=${direction}`),
  deleteMilestone: (id: number) => call<void>('DELETE', `/api/milestones/${id}`),
  addMilestones: async (goalId: number, list: { title: string; targetDate: string | null; targetValue?: number | null }[]) => {
    for (const m of list) await call<Milestone>('POST', `/api/goals/${goalId}/milestones`, m);
  },

  logProgress: (goalId: number, entry: { date: string; kind: 'ADD' | 'SET'; amount: number; note: string }) =>
    call<GoalDetail>('POST', `/api/goals/${goalId}/progress`, entry),
  deleteProgress: (id: number) => call<GoalDetail>('DELETE', `/api/progress/${id}`),

  tasksForMilestones: (ids: number[]) =>
    ids.length === 0 ? Promise.resolve([] as Task[]) : call<Task[]>('GET', `/api/tasks?milestoneIds=${ids.join(',')}`),
  createTask: (task: { title: string; milestoneId?: number; lifeAreaId?: number | null; planMonth?: string | null; plannedDate?: string | null; kind?: TaskKind }) =>
    call<Task>('POST', '/api/tasks', task),
  updateTask: (id: number, patch: { title?: string; status?: TaskStatus; planMonth?: string; kind?: TaskKind }) =>
    call<Task>('PATCH', `/api/tasks/${id}`, patch),
  deleteTask: (id: number) => call<void>('DELETE', `/api/tasks/${id}`),
  moveTask: (id: number, move: Move) => call<Task>('POST', `/api/tasks/${id}/schedule`, move),
  milestoneContext: (ids: number[]) =>
    ids.length === 0 ? Promise.resolve([] as MilestoneContext[]) : call<MilestoneContext[]>('GET', `/api/milestones/context?ids=${ids.join(',')}`),

  monthPlan: (month: string) => call<MonthPlanView>('GET', `/api/months/${month}`),
  monthCalendar: (month: string) => call<MonthCalendar>('GET', `/api/months/${month}/calendar`),
  rateMonth: (month: string, stars: number | null) => call<MonthPlanView>('PUT', `/api/months/${month}/rating`, { stars }),
  noteMonth: (month: string, text: string) => call<MonthPlanView>('PUT', `/api/months/${month}/note`, { text }),
  bringUnfinished: (month: string) => call<MonthPlanView>('POST', `/api/months/${month}/bring-unfinished`),
  /** The red box on this week: carry last week's unfinished tasks here, or leave them in the backlog list. */
  decideUnfinished: (week: string, action: 'CARRY' | 'LEAVE', taskId?: number) => call<MonthPlanView>('POST', `/api/weeks/${week}/unfinished`, { action, taskId }),
  placeInWeek: (week: string, taskId: number, section: WeekSection) => call<Placement>('POST', `/api/weeks/${week}/place`, { taskId, section }),
  addNewDayPriority: (date: string, title: string) => call<NewPriority>('POST', `/api/days/${date}/priorities/new`, { title }),
  tagTask: (id: number, lifeAreaId: number | null) => call<Task>('PUT', `/api/tasks/${id}/life-area`, { lifeAreaId }),
  addMonthGoal: (month: string, goal: { title?: string; milestoneId?: number }) => call<MonthGoal[]>('POST', `/api/months/${month}/goals`, goal),
  orderMonthGoals: (month: string, ids: number[]) => call<MonthGoal[]>('PUT', `/api/months/${month}/goals/order`, { ids }),
  renameMonthGoal: (id: number, title: string) => call<MonthGoal[]>('PUT', `/api/month-goals/${id}`, { title }),
  removeMonthGoal: (id: number) => call<MonthGoal[]>('DELETE', `/api/month-goals/${id}`),
  addGoalStep: (id: number, title: string) => call<MonthGoal[]>('POST', `/api/month-goals/${id}/steps`, { title }),
  orderGoalSteps: (id: number, ids: number[]) => call<MonthGoal[]>('PUT', `/api/month-goals/${id}/steps/order`, { ids }),
  openMilestones: (year: number) => call<OpenAnnualGoal[]>('GET', `/api/annual-goals/open-milestones?year=${year}`),
  week: (week: string) => call<WeekView>('GET', `/api/weeks/${week}`),
  /** The Month Backlog cut into columns: LIST (the notebook), STATUS or WEEK. */
  monthBacklog: (month: string, sort: BacklogSort) => call<BacklogBoard>('GET', `/api/months/${month}/backlog?sort=${sort}`),
  /** The Week Planning tab for one week. */
  weekPlan: (week: string) => call<WeekPlanView>('GET', `/api/weeks/${week}/plan`),
  /** "Pick From Backlog": several ticked tasks into a week's Top 5 or Other Important Tasks at once. */
  placeAllInWeek: (week: string, taskIds: number[], section: WeekSection) => call<Placement>('POST', `/api/weeks/${week}/place`, { taskIds, section }),
  day: (date: string) => call<DayView>('GET', `/api/days/${date}`),
  setWeekPriorities: (week: string, taskIds: number[]) => call<WeekView>('PUT', `/api/weeks/${week}/priorities`, { taskIds }),
  setDayOrder: (date: string, taskIds: number[]) => call<DayView>('PUT', `/api/days/${date}/order`, { taskIds }),
  setDayPriorities: (date: string, taskIds: number[]) => call<DayView>('PUT', `/api/days/${date}/priorities`, { taskIds }),
  rateDay: (date: string, stars: number | null) => call<DayView>('PUT', `/api/days/${date}/rating`, { stars }),
  noteDay: (date: string, text: string) => call<DayView>('PUT', `/api/days/${date}/note`, { text }),
  healthDay: (date: string) => call<HealthDay>('GET', `/api/health/days/${date}`),
  saveHealthDay: (date: string, log: HealthLog) => call<HealthDay>('PUT', `/api/health/days/${date}`, log),
  healthTargets: () => call<HealthTargets>('GET', '/api/health/targets'),
  saveHealthTargets: (t: HealthTargets) => call<HealthTargets>('PUT', '/api/health/targets', t),
  streak: () => call<Streak>('GET', '/api/system/streak'),
  history: () => call<HistoryState>('GET', '/api/history'),
  undo: () => call<HistoryState>('POST', '/api/history/undo'),
  redo: () => call<HistoryState>('POST', '/api/history/redo'),

  brainDump: (view: 'inbox' | 'notes' | 'done') => call<BrainDumpEntry[]>('GET', `/api/braindump?view=${view}`),
  brainDumpCount: () => call<{ inbox: number }>('GET', '/api/braindump/count'),
  capture: (text: string) => call<BrainDumpEntry>('POST', '/api/braindump', { text }),
  brainDumpOn: (date: string) => call<BrainDumpEntry[]>('GET', `/api/braindump/day/${date}`),
  editEntry: (id: number, text: string) => call<BrainDumpEntry>('PATCH', `/api/braindump/${id}`, { text }),
  entryToTask: (id: number, task: { title: string; lifeAreaId?: number | null; planMonth?: string | null; plannedDate?: string | null }) =>
    call<BrainDumpEntry>('POST', `/api/braindump/${id}/to-task`, task),
  entryToGoal: (id: number, goalId: number) => call<BrainDumpEntry>('POST', `/api/braindump/${id}/to-goal`, { goalId }),
  entryAsNote: (id: number) => call<BrainDumpEntry>('POST', `/api/braindump/${id}/note`),
  dismissEntry: (id: number) => call<BrainDumpEntry>('POST', `/api/braindump/${id}/dismiss`),
  reopenEntry: (id: number) => call<BrainDumpEntry>('POST', `/api/braindump/${id}/reopen`),
  deleteEntry: (id: number) => call<void>('DELETE', `/api/braindump/${id}`),
};

export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
/** One routine on the Daily Routines page. Rest days never count, in any number below. */
export type RoutineRow = {
  id: number;
  name: string;
  checks: string[];
  /** Days this routine doesn't apply this month (weekly and single), shown as dark boxes. */
  restDays: string[];
  /** Weekly rest days, for example ['SATURDAY', 'SUNDAY']. */
  restWeekdays: Weekday[];
  /** Ticks up to today, out of `possible` days that count up to today ("so far"). */
  done: number;
  possible: number;
  rate: number | null;
  /** Days that count in the whole month, and done out of them as a % (the row's "10/28 · 36%"). */
  eligible: number;
  monthRate: number | null;
  /** Last month's final %, or null when the routine wasn't on last month's list. */
  previousRate: number | null;
  /** Days in a row ticked, up to today (or yesterday while today isn't ticked yet); rest days are stepped over. */
  streak: number;
  /** True when chosen for "My Streaks" (up to 3). None chosen: the card shows the 3 longest streaks. */
  streakPick: boolean;
};
export type RoutineMonth = {
  month: string;
  today: string;
  days: string[];
  routines: RoutineRow[];
  done: number;
  possible: number;
  rate: number | null;
  eligible: number;
  monthRate: number | null;
  previousRate: number | null;
  carriedFrom: string | null;
  /** Each day's score, worked out by the server (the one place the counting rules live). In date order. */
  dayCounts: DayCount[];
};
/** One day: `done` of `counted` routines; `restingIds` are resting that day and not ticked. */
export type DayCount = { day: string; done: number; counted: number; restingIds: number[] };

/** The server's score for one day of a month view (screens show it; they never count on their own). */
export const dayCount = (view: RoutineMonth, day: string): DayCount =>
  view.dayCounts.find((c) => c.day === day) ?? { day, done: 0, counted: 0, restingIds: [] };

/** True when the day is a dark rest-day box in the grid (drawing only; counting is the server's job). */
export const restsOn = (r: RoutineRow, day: string) => r.restDays.includes(day);

export type BoardTask = { id: number; title: string; lifeAreaId: number | null; plannedWeek: string | null; plannedDate: string | null; doneDate: string | null };
export type MonthBoard = { month: string; toDo: BoardTask[]; planned: BoardTask[]; done: BoardTask[]; dropped: number };
export type PeriodKind = 'week' | 'month' | 'quarter';
export type PeriodStats = {
  label: string;
  start: string;
  end: string;
  current: boolean;
  tasksPlanned: number;
  tasksDone: number;
  prioritiesSet: number;
  prioritiesDone: number;
  routineDone: number;
  routinePossible: number;
  routineRate: number | null;
};
export type GoalTrend = {
  goalId: number;
  title: string;
  lifeAreaId: number;
  status: GoalStatus;
  unit: string | null;
  target: number | null;
  values: number[];
  percents: (number | null)[];
};
export type Trends = {
  period: string;
  periods: PeriodStats[];
  goals: GoalTrend[];
  areas: { id: number; name: string; color: string }[];
};

export const routinesApi = {
  month: (month: string) => call<RoutineMonth>('GET', `/api/routines/${month}`),
  add: (month: string, name: string) => call<RoutineMonth>('POST', `/api/routines/${month}`, { name }),
  rename: (id: number, name: string) => call<void>('PATCH', `/api/routines/item/${id}`, { name }),
  remove: (month: string, id: number) => call<RoutineMonth>('DELETE', `/api/routines/${month}/${id}`),
  reorder: (month: string, routineIds: number[]) => call<RoutineMonth>('PUT', `/api/routines/${month}/order`, { routineIds }),
  check: (id: number, day: string, done: boolean) => call<void>('PUT', `/api/routines/item/${id}/checks/${day}`, { done }),
  restWeekdays: (month: string, id: number, weekdays: Weekday[]) =>
    call<RoutineMonth>('PUT', `/api/routines/${month}/${id}/rest-weekdays`, { weekdays }),
  chooseStreaks: (month: string, routineIds: number[]) =>
    call<RoutineMonth>('PUT', `/api/routines/${month}/streak-picks`, { routineIds }),
  restDay: (id: number, day: string, rest: boolean) => call<RoutineMonth>('PUT', `/api/routines/item/${id}/rest-days/${day}`, { rest }),
};

export const insightsApi = {
  board: (month: string) => call<MonthBoard>('GET', `/api/insights/board/${month}`),
  trends: (period: PeriodKind, count: number) => call<Trends>('GET', `/api/insights/trends?period=${period}&count=${count}`),
};

/** iPhone Sync on the Mac (Settings). `changes` = rows the last check changed; `message` = a note in plain words. */
export type PhoneSyncStatus = {
  on: boolean; folder: string; lastReceived: string | null; lastSent: string | null; changes: number; message: string | null;
};
export const phoneSyncApi = {
  status: () => call<PhoneSyncStatus>('GET', '/api/phone-sync'),
  turn: (on: boolean) => call<PhoneSyncStatus>('PUT', '/api/phone-sync', { on }),
  check: () => call<PhoneSyncStatus>('POST', '/api/phone-sync/check'),
};

export const backupApi = {
  exportUrl: '/api/backup/export',
  restore: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/backup/restore', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message ?? `Restore failed (HTTP ${res.status})`);
    return data as { restartRequired: boolean };
  },
  status: () => call<{ restartRequired: boolean }>('GET', '/api/backup/restore'),
  cancel: () => call<{ restartRequired: boolean }>('DELETE', '/api/backup/restore'),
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
  return toIso(new Date());
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses YYYY-MM-DD as a local date at noon, so adding days never crosses a time-zone edge. */
export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(iso: string, days: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

/** ISO week such as 2027-W03; weeks start on Monday. */
export function isoWeek(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCDate(date.getUTCDate() - day + 3); // the Thursday of this week decides the year
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${pad(week)}`;
}

export function addMonths(ym: string, months: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + months, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Tuesday, 19 January" */
export function formatLongDate(iso: string): string {
  const d = fromIso(iso);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS[fromIso(iso).getDay()].slice(0, 3);
}

/** "18 to 24 Jan 2027" */
export function formatRange(start: string, end: string): string {
  const s = fromIso(start);
  const e = fromIso(end);
  const sm = MONTHS[s.getMonth()];
  const em = MONTHS[e.getMonth()];
  return sm === em ? `${s.getDate()} to ${e.getDate()} ${em} ${e.getFullYear()}` : `${s.getDate()} ${sm} to ${e.getDate()} ${em} ${e.getFullYear()}`;
}

/** The Monday of an ISO week such as 2027-W03 (week 1 is the week holding 4 January). */
export function weekStart(week: string): string {
  const year = Number(week.slice(0, 4));
  const n = Number(week.slice(6));
  const jan4 = `${year}-01-04`;
  const day = (fromIso(jan4).getDay() + 6) % 7; // Monday = 0
  return addDays(jan4, -day + (n - 1) * 7);
}

/** The month a week belongs to: the one holding its Thursday, as YYYY-MM. */
export function monthOfWeek(week: string): string {
  return addDays(weekStart(week), 3).slice(0, 7);
}

/**
 * "Dec-Week-2 (#W50)": the short month name, the week's number within its month, and the ISO week number.
 * A week belongs to the month holding its Thursday, so the Thursday's day of the month gives the number.
 */
export function weekName(week: string): string {
  const thursday = addDays(weekStart(week), 3);
  const [, m, d] = thursday.split('-').map(Number);
  return `${MONTHS[m - 1]}-Week-${Math.floor((d - 1) / 7) + 1} (#W${Number(week.slice(6))})`;
}

/** "7 to 13 Dec": a week's dates without the year, for short labels. */
export function weekDates(week: string): string {
  const start = weekStart(week);
  return formatRange(start, addDays(start, 6)).replace(/ \d{4}$/, '');
}

export function formatMonthLong(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

// --- local AI (optional) ---

export type AiProvider = 'LOCAL' | 'OPENAI' | 'CLAUDE';
export type AiCloudOption = { provider: AiProvider; label: string; model: string; configured: boolean; keyVariable: string };
export type AiStatus = {
  enabled: boolean;
  /** Chosen in Settings; LOCAL unless the person opted in to a cloud provider. */
  provider: AiProvider;
  /** Who would answer right now (the chosen provider, or LOCAL as fallback); null if nobody can. */
  answeredBy: AiProvider | null;
  activeModel: string | null;
  running: boolean;
  model: string;
  modelInstalled: boolean;
  ready: boolean;
  problem: string | null;
  installedModels: string[];
  recommended: { name: string; note: string }[];
  cloud: AiCloudOption[];
};
export type SmartGoalDraft = {
  title: string;
  description: string | null;
  metricUnit: string;
  startValue: number;
  targetValue: number | null;
  deadline: string;
  milestones: { title: string; targetDate: string | null }[];
  explanation: string | null;
};
export type BrainDumpSuggestion = {
  kind: 'TASK' | 'GOAL' | 'NOTE';
  title: string;
  lifeAreaId: number | null;
  when: 'TODAY' | 'THIS_MONTH' | 'NEXT_MONTH' | null;
  plannedDate: string | null;
  planMonth: string | null;
  reason: string | null;
};
export type Top3Suggestion = { picks: { taskId: number; title: string; reason: string | null }[]; note: string | null };

export type TileSize = 'S' | 'M' | 'L' | 'T';
export type VisionTile = {
  id: number;
  year: number;
  goalId: number | null;
  title: string;
  affirmation: string | null;
  imageIdea: string | null;
  image: string | null;
  color: string | null;
  size: TileSize;
  position: number;
};
export type VisionBoard = { year: number; theme: string | null; tiles: VisionTile[] };
export type TileInput = { goalId: number | null; title: string; affirmation: string | null; imageIdea: string | null; color: string | null; size: TileSize };
export type VisionDesign = {
  year: number;
  theme: string | null;
  tiles: { goalId: number; title: string; lifeAreaId: number; affirmation: string | null; imageIdea: string | null }[];
};

export const visionApi = {
  board: (year: number) => call<VisionBoard>('GET', `/api/vision/${year}`),
  setTheme: (year: number, theme: string) => call<VisionBoard>('PUT', `/api/vision/${year}/theme`, { theme }),
  addTile: (year: number, input: TileInput) => call<VisionTile>('POST', `/api/vision/${year}/tiles`, input),
  fromGoals: (year: number) => call<VisionBoard>('POST', `/api/vision/${year}/from-goals`),
  order: (year: number, ids: number[]) => call<VisionBoard>('PUT', `/api/vision/${year}/order`, ids),
  updateTile: (id: number, input: TileInput) => call<VisionTile>('PUT', `/api/vision/tiles/${id}`, input),
  deleteTile: (id: number) => call<void>('DELETE', `/api/vision/tiles/${id}`),
  removeImage: (id: number) => call<VisionTile>('DELETE', `/api/vision/tiles/${id}/image`),
  setImage: async (id: number, file: File): Promise<VisionTile> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`/api/vision/tiles/${id}/image`, { method: 'POST', body: form });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.message ?? `Could not add the picture (HTTP ${res.status})`);
    return data as VisionTile;
  },
  imageUrl: (name: string) => `/api/vision/images/${name}`,
};

export const aiApi = {
  status: () => call<AiStatus>('GET', '/api/ai/status'),
  settings: (s: { enabled?: boolean; model?: string; provider?: AiProvider }) => call<AiStatus>('PUT', '/api/ai/settings', s),
  smartGoal: (idea: string, lifeAreaId: number | null, year: number | null) =>
    call<SmartGoalDraft>('POST', '/api/ai/smart-goal', { idea, lifeAreaId, year }),
  brainDump: (entryId: number) => call<BrainDumpSuggestion>('POST', `/api/ai/braindump/${entryId}`),
  top3: (date: string) => call<Top3Suggestion>('POST', `/api/ai/top3/${date}`),
  vision: (year: number) => call<VisionDesign>('POST', `/api/ai/vision/${year}`),
  explain: (period: PeriodKind) => call<{ period: string; text: string }>('POST', `/api/ai/explain?period=${period}`),
};

// --- My Health page (docs/specs/2026-12-my-health-page.md). Every count arrives worked out by the server. ---

export type HabitPeriod = 'DAY' | 'WEEK' | 'MONTH';
export type DayState = 'DONE' | 'MISSED' | 'REST' | 'FUTURE';

/** One health habit's month. `days` has one state per day from `from` (a Monday) to the Sunday after month end. */
export type Habit = {
  routineId: number; name: string; per: HabitPeriod; times: number; from: string; days: DayState[];
  weeks: { monday: string; done: number; target: number; met: boolean }[];
  monthDone: number; monthTarget: number; soFarTarget: number; streak: number; streakUnit: string;
};
export type HabitChoice = { routineId: number; name: string; onHealth: boolean; per: HabitPeriod; times: number };

export type Measure = { value: number; change: number | null; day: string };
export type TestResult = { id: number | null; day: string; name: string; value: number; unit: string | null; note: string | null };
export type ComingUpKind = 'CHECKIN' | 'REVIEW' | 'TEST' | 'OTHER';
export type Repeat = 'NONE' | 'DAYS' | 'MONTH_DAY' | 'MONTH_END' | 'YEARS';
export type ComingUp = {
  id: number; title: string; dueDay: string; daysLeft: number; when: string; repeatText: string;
  repeat: Repeat; repeatN: number; kind: ComingUpKind; lastDone: string | null;
};
export type BodyCheckin = {
  day: string; weightKg: number | null; waistCm: number | null; hipsCm: number | null; armsCm: number | null;
  thighsCm: number | null; note: string | null;
};
export type DailyNumbers = { day: string; water: number | null; sleepHours: number | null; calories: number | null; protein: number | null; steps: number | null };
export type Averages = Omit<DailyNumbers, 'day'>;
export type Point = { day: string; value: number };

export type HealthMonthPage = {
  month: string; today: string;
  summary: { habitsDone: number; habitsTarget: number; habitsPercent: number | null; weight: Measure | null; waist: Measure | null; latestTest: TestResult | null };
  habits: Habit[]; comingUp: ComingUp[];
  weight: { actual: Point[]; plan: Point[] };
  steps: Point[]; stepsTarget: number; checkins: BodyCheckin[];
  daily: DailyNumbers[]; averages: Averages; targets: HealthTargets;
  review: { month: string; saved: boolean } | null;
};

export type GoalCard = {
  id: number; title: string; unit: string | null; start: number; target: number | null; current: number;
  percent: number | null; expectedPercent: number; pace: Pace | null; status: GoalStatus; progressBy: ProgressBy; source: GoalSource;
  milestones: { id: number; title: string; targetDate: string | null; targetValue: number | null; credit: number; met: boolean }[];
};
export type HealthGoalsTab = {
  year: number; percent: number | null; expectedPercent: number; onTrack: number; withPace: number;
  milestonesMet: number; milestonesTotal: number; next: { goalTitle: string; title: string; targetDate: string } | null;
  goals: GoalCard[];
};

export type Pixel = { day: string; done: number[]; count: number; level: number; future: boolean };
export type HealthPixels = {
  year: number; habits: { id: number; name: string }[]; days: Pixel[];
  activeDays: number; perfectDays: number; bestRun: number; currentRun: number;
};

export type HealthReview = {
  month: string;
  habits: { percent: number | null; lastMonthPercent: number | null; best: HabitScore | null; habits: HabitScore[] };
  numbers: { weight: Change | null; waist: Change | null; averages: Averages; daysLogged: number };
  goals: { title: string; from: number | null; to: number | null; moved: number }[];
  bestStreak: { habit: string; length: number; unit: string } | null;
  milestonesMet: { goalTitle: string; title: string }[];
  saved: boolean; notes: string | null; nextTargets: string | null;
};
export type HabitScore = { name: string; done: number; target: number; percent: number | null };
export type Change = { from: number | null; to: number | null; change: number | null };

export type ComingUpInput = { title: string; dueDay: string; repeat: Repeat; repeatN: number; kind: ComingUpKind };

export const myHealthApi = {
  month: (month: string) => call<HealthMonthPage>('GET', `/api/health/month/${month}`),
  goals: (year: number) => call<HealthGoalsTab>('GET', `/api/health/goals/${year}`),
  pixels: (year: number) => call<HealthPixels>('GET', `/api/health/pixels/${year}`),
  orderGoals: (year: number, ids: number[]) => call<void>('PUT', '/api/health/goals/order', { year, ids }),

  saveCheckin: (day: string, c: Omit<BodyCheckin, 'day'>) => call<void>('PUT', `/api/health/checkins/${day}`, c),
  deleteCheckin: (day: string) => call<void>('DELETE', `/api/health/checkins/${day}`),
  addTest: (t: Omit<TestResult, 'id'>) => call<void>('POST', '/api/health/tests', t),

  addItem: (i: ComingUpInput) => call<void>('POST', '/api/health/coming-up', i),
  updateItem: (id: number, i: ComingUpInput) => call<void>('PUT', `/api/health/coming-up/${id}`, i),
  itemDone: (id: number) => call<void>('POST', `/api/health/coming-up/${id}/done`),
  deleteItem: (id: number) => call<void>('DELETE', `/api/health/coming-up/${id}`),

  review: (month: string) => call<HealthReview>('GET', `/api/health/review/${month}`),
  saveReview: (month: string, notes: string, nextTargets: string) =>
    call<void>('PUT', `/api/health/review/${month}`, { notes, nextTargets }),

  habitChoices: (month: string) => call<HabitChoice[]>('GET', `/api/health/habits/choices/${month}`),
  saveHabit: (routineId: number, onHealth: boolean, per: HabitPeriod, times: number) =>
    call<void>('PUT', `/api/health/habits/${routineId}`, { onHealth, per, times }),
  orderHabits: (month: string, ids: number[]) => call<void>('PUT', '/api/health/habits/order', { month, ids }),
};
