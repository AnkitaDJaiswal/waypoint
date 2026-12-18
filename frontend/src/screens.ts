// The main screens, in sidebar order. Each is filled in during the phase shown.
export const SCREENS = [
  { path: '/today', label: 'Today', purpose: 'Top 3 priority tasks, other tasks and today’s routines.', phase: 2 },
  { path: '/month', label: 'Month Planner', purpose: 'Set the month’s top 3 goals, then plan its tasks into weeks.', phase: 2 },
  { path: '/routines', label: 'Daily Routines', purpose: 'This month’s daily routines: a box per day, rest days, streaks and the month’s score.', phase: 3 },
  { path: '/health', label: 'My Health', purpose: 'Health habits, the monthly check-in and review, health goals and the year in pixels.', phase: 3 },
  { path: '/goals', label: 'Annual Goals', purpose: 'Yearly SMART goals by life area, with milestones and tasks.', phase: 1 },
  { path: '/vision', label: 'Vision Board', purpose: 'Your board for the year, built from your goals.', phase: 5 },
  { path: '/braindump', label: 'My Brain Dump', purpose: 'Write anything down, then turn it into a task or goal.', phase: 2 },
  { path: '/dashboard', label: 'Dashboard', purpose: 'Weekly, monthly and quarterly progress and trends.', phase: 3 },
] as const;
