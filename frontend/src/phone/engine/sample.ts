import { firstDay, monthOf, plusDays, plusMonths, type Day } from './dates';
import type { Routines } from './routines';

/** In plain words: made-up routines for trying the app. They never reach the Mac's real data. */
const SAMPLE: { name: string; missEvery: number; weekendsOff?: boolean }[] = [
  { name: 'Walk 30 minutes', missEvery: 9 },
  { name: 'Read 10 pages', missEvery: 13 },
  { name: 'Drink 8 glasses of water', missEvery: 50 },
  { name: 'Strength workout', missEvery: 3 },
  { name: 'Clear the work inbox', missEvery: 7, weekendsOff: true },
  { name: 'Plan tomorrow', missEvery: 5 },
];

export function fillWithSample(routines: Routines, today: Day) {
  const start = plusMonths(monthOf(today), -1);
  SAMPLE.forEach((s) => routines.add(start, s.name));
  const ids = routines.month(start).routines.map((r) => r.id);
  SAMPLE.forEach((s, i) => { if (s.weekendsOff) routines.setRestWeekdays(start, ids[i], ['SATURDAY', 'SUNDAY']); });
  routines.month(monthOf(today)); // carries the list over
  let n = 0;
  for (let day = firstDay(start); day < today; day = plusDays(day, 1)) {
    n++;
    const resting = new Set(routines.month(monthOf(day)).dayCounts.find((c) => c.day === day)!.restingIds);
    SAMPLE.forEach((s, i) => { if (n % s.missEvery !== 0 && !resting.has(ids[i])) routines.check(ids[i], day, true); });
  }
}
