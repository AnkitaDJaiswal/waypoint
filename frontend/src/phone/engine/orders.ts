import type { HealthLog, HealthTargets, Move } from '../../api';
import { BrainDump } from './brainDump';
import { parseMonth } from './calendar';
import type { Database } from './database';
import type { Moment, WeekdayName } from './dates';
import { Days } from './days';
import { Goals } from './goals';
import { Health } from './health';
import { Priorities } from './priorities';
import { Routines } from './routines';
import { RoutineStore } from './routineStore';
import { Tasks, type NewTask, type TaskPatch } from './tasks';
import { TaskStore } from './taskStore';

export type Body = Record<string, unknown>;
type Handler = (params: string[], body: Body) => unknown;
/** What is asked (method and address) and who does it. */
export type Order = [method: string, address: RegExp, handler: Handler];

/**
 * In plain words: the phone's list of orders: which address goes to which rule. It is the twin of the controllers in
 * Java, with the same addresses, and holds no rules itself. A new page on the iPhone adds its orders here.
 */
export function ordersFor(db: Database, now: () => Moment, automatically: (change: () => void) => void): Order[] {
  const today = () => now().slice(0, 10);
  const routines = new Routines(new RoutineStore(db), today, automatically);
  const taskStore = new TaskStore(db);
  const priorities = new Priorities(db);
  const tasks = new Tasks(taskStore, priorities, today);
  const days = new Days(db, taskStore, tasks, priorities, now);
  const health = new Health(db, today);
  const brainDump = new BrainDump(db, now);
  const goals = new Goals(db);
  return [
    // Daily Routines
    ['GET', /^\/api\/routines\/([^/]+)$/, ([m]) => routines.month(parseMonth(m))],
    ['POST', /^\/api\/routines\/([^/]+)$/, ([m], b) => routines.add(parseMonth(m), b.name as string)],
    ['PATCH', /^\/api\/routines\/item\/(-?\d+)$/, ([id], b) => routines.rename(Number(id), b.name as string)],
    ['DELETE', /^\/api\/routines\/([^/]+)\/(-?\d+)$/, ([m, id]) => routines.remove(parseMonth(m), Number(id))],
    ['PUT', /^\/api\/routines\/([^/]+)\/order$/, ([m], b) => routines.reorder(parseMonth(m), b.routineIds as number[])],
    ['PUT', /^\/api\/routines\/([^/]+)\/streak-picks$/, ([m], b) => routines.chooseStreaks(parseMonth(m), b.routineIds as number[])],
    ['PUT', /^\/api\/routines\/item\/(-?\d+)\/checks\/([\d-]+)$/, ([id, day], b) => routines.check(Number(id), day, b.done as boolean)],
    ['PUT', /^\/api\/routines\/([^/]+)\/(-?\d+)\/rest-weekdays$/, ([m, id], b) => routines.setRestWeekdays(parseMonth(m), Number(id), b.weekdays as WeekdayName[])],
    ['PUT', /^\/api\/routines\/item\/(-?\d+)\/rest-days\/([\d-]+)$/, ([id, day], b) => routines.setRestDay(Number(id), day, b.rest as boolean)],
    // Today: the day
    ['GET', /^\/api\/days\/([\d-]+)$/, ([day]) => days.view(day)],
    ['PUT', /^\/api\/days\/([\d-]+)\/order$/, ([day], b) => days.setOrder(day, b.taskIds as number[])],
    ['PUT', /^\/api\/days\/([\d-]+)\/priorities$/, ([day], b) => days.setPriorities(day, b.taskIds as number[])],
    ['POST', /^\/api\/days\/([\d-]+)\/priorities\/new$/, ([day], b) => days.addPriority(day, b.title as string)],
    ['PUT', /^\/api\/days\/([\d-]+)\/rating$/, ([day], b) => days.rate(day, b.stars as number | null)],
    ['PUT', /^\/api\/days\/([\d-]+)\/note$/, ([day], b) => days.note(day, b.text as string)],
    // Today: tasks and day-to-day activities
    ['POST', /^\/api\/tasks$/, (_, b) => tasks.create(b as NewTask)],
    ['PATCH', /^\/api\/tasks\/(-?\d+)$/, ([id], b) => tasks.update(Number(id), b as TaskPatch)],
    ['DELETE', /^\/api\/tasks\/(-?\d+)$/, ([id]) => tasks.delete(Number(id))],
    ['POST', /^\/api\/tasks\/(-?\d+)\/schedule$/, ([id], b) => tasks.move(Number(id), b as Move)],
    // Today's Health
    ['GET', /^\/api\/health\/days\/([\d-]+)$/, ([day]) => health.day(day)],
    ['PUT', /^\/api\/health\/days\/([\d-]+)$/, ([day], b) => health.save(day, b as Partial<HealthLog>)],
    ['GET', /^\/api\/health\/targets$/, () => health.targets()],
    ['PUT', /^\/api\/health\/targets$/, (_, b) => health.saveTargets(b as HealthTargets)],
    // My Brain Dump, as far as Today and Quick Capture need it
    ['GET', /^\/api\/braindump\/day\/([\d-]+)$/, ([day]) => brainDump.writtenOn(day)],
    ['GET', /^\/api\/braindump\/count$/, () => brainDump.inboxCount()],
    ['POST', /^\/api\/braindump$/, (_, b) => brainDump.capture(b.text as string)],
    // Where a task comes from
    ['GET', /^\/api\/life-areas$/, () => goals.lifeAreas()],
    ['GET', /^\/api\/milestones\/context\?ids=([-\d,]+)$/, ([ids]) => goals.milestoneContext(ids.split(',').map(Number))],
  ];
}

const NOUNS: Record<string, string> = { tasks: 'task', days: 'day plan', routines: 'routine', braindump: 'brain dump' };

/** The change's name on Undo, in the same words as the Mac (UndoRecordingFilter.java). */
export function labelOf(method: string, url: string): string {
  const noun = NOUNS[url.split('/')[2]] ?? 'change';
  if (url.includes('/schedule')) return `Move ${noun}`;
  if (url.includes('/priorities')) return 'Change priorities';
  if (url.includes('/order')) return 'Reorder';
  if (url.includes('/rating')) return 'Rate the day';
  if (url.includes('/note')) return 'Note about the day';
  if (url.includes('/checks')) return 'Tick routine';
  if (url.includes('/rest-')) return 'Change rest days';
  if (url.includes('/streak-picks')) return 'Choose streaks';
  return `${{ POST: 'Add', DELETE: 'Delete' }[method] ?? 'Change'} ${noun}`;
}
