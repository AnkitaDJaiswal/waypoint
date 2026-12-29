import { BrainDump } from './brainDump';
import type { Database } from './database';
import { firstDay, monthOf, plusDays, plusMonths, type Day, type Moment } from './dates';
import { Days } from './days';
import { Health } from './health';
import { Priorities } from './priorities';
import { Routines } from './routines';
import { RoutineStore } from './routineStore';
import { Tasks } from './tasks';
import { TaskStore } from './taskStore';

// In plain words: made-up routines, tasks and numbers for trying the app. They never reach the Mac's real data.

const ROUTINES: { name: string; missEvery: number; weekendsOff?: boolean }[] = [
  { name: 'Walk 30 minutes', missEvery: 9 },
  { name: 'Read 10 pages', missEvery: 13 },
  { name: 'Drink 8 glasses of water', missEvery: 50 },
  { name: 'Strength workout', missEvery: 3 },
  { name: 'Clear the work inbox', missEvery: 7, weekendsOff: true },
  { name: 'Plan tomorrow', missEvery: 5 },
];
const TOP_THREE = ['Finish the project report', 'Book the train tickets', 'Study for one hour'];
const OTHER_TASKS = ['Reply to the bank', 'Clean the desk'];
const ACTIVITIES = ['Buy milk and bread', 'Water the plants', 'Pay the phone bill'];

export function fillWithSample(db: Database, now: Moment) {
  const today = now.slice(0, 10);
  fillRoutines(new Routines(new RoutineStore(db), () => today, (change) => change()), today);
  fillToday(db, now, today);
}

function fillRoutines(routines: Routines, today: Day) {
  const start = plusMonths(monthOf(today), -1);
  ROUTINES.forEach((s) => routines.add(start, s.name));
  const ids = routines.month(start).routines.map((r) => r.id);
  ROUTINES.forEach((s, i) => { if (s.weekendsOff) routines.setRestWeekdays(start, ids[i], ['SATURDAY', 'SUNDAY']); });
  routines.month(monthOf(today)); // carries the list over
  let n = 0;
  for (let day = firstDay(start); day < today; day = plusDays(day, 1)) {
    n++;
    const resting = new Set(routines.month(monthOf(day)).dayCounts.find((c) => c.day === day)!.restingIds);
    ROUTINES.forEach((s, i) => { if (n % s.missEvery !== 0 && !resting.has(ids[i])) routines.check(ids[i], day, true); });
  }
}

function fillToday(db: Database, now: Moment, today: Day) {
  const store = new TaskStore(db);
  const priorities = new Priorities(db);
  const tasks = new Tasks(store, priorities, () => today);
  const days = new Days(db, store, tasks, priorities, () => now);
  TOP_THREE.forEach((title) => days.addPriority(today, title));
  const others = OTHER_TASKS.map((title) => tasks.create({ title, plannedDate: today }));
  const activities = ACTIVITIES.map((title) => tasks.create({ title, plannedDate: today, kind: 'ACTIVITY' }));
  [others[1], activities[0]].forEach((t) => tasks.update(t.id, { status: 'DONE' }));
  new Health(db, () => today).save(today, { water: 4, wake: '06:20', sleep: '22:50', steps: 5200 });
  new BrainDump(db, () => now).capture('Idea: a shelf for the books in the hall');
}
