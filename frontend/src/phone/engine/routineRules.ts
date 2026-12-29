import { daysBetween, firstDay, lastDay, monthOf, plusDays, WEEKDAYS, weekdayOf, type Day, type Month, type WeekdayName } from './dates';

// In plain words: the counting rules for routines, the TypeScript twin of ListedRoutine, Tally and Streaks in Java.
// When a rule changes there, change it here too: shared-tests/routines.json checks that both give the same answers.

/** "Done out of possible", for example 10 out of 28. Rest days are never in `possible`. */
export class Tally {
  static readonly NONE = new Tally(0, 0);

  constructor(readonly done: number, readonly possible: number) {}

  plus(other: Tally): Tally {
    return new Tally(this.done + other.done, this.possible + other.possible);
  }

  /** A whole-number %, or null when nothing counted. */
  get rate(): number | null {
    return this.possible === 0 ? null : Math.round((100 * this.done) / this.possible);
  }
}

/** One routine on one month's list, with its rest days. */
export class ListedRoutine {
  constructor(
    readonly routineId: number,
    readonly name: string,
    readonly month: Month,
    private readonly weekly: ReadonlySet<WeekdayName>,
    private readonly singleDays: ReadonlySet<Day>,
  ) {}

  isWeeklyRest(day: Day): boolean {
    return this.weekly.has(weekdayOf(day));
  }

  isRest(day: Day): boolean {
    return this.isWeeklyRest(day) || this.singleDays.has(day);
  }

  /** THE rule for one day: it counts unless it is a rest day; a rest day ticked anyway counts. */
  counts(day: Day, ticks: ReadonlySet<Day>): boolean {
    return !this.isRest(day) || ticks.has(day);
  }

  /** The days that count between two dates, clipped to this month. */
  countedDays(from: Day, to: Day, ticks: ReadonlySet<Day>): Day[] {
    const start = from > firstDay(this.month) ? from : firstDay(this.month);
    const end = to < lastDay(this.month) ? to : lastDay(this.month);
    return daysBetween(start, end).filter((d) => this.counts(d, ticks));
  }

  tally(ticks: ReadonlySet<Day>, from: Day, to: Day): Tally {
    const counted = this.countedDays(from, to, ticks);
    return new Tally(counted.filter((d) => ticks.has(d)).length, counted.length);
  }

  get restWeekdays(): WeekdayName[] {
    return WEEKDAYS.filter((d) => this.weekly.has(d));
  }

  get allRestDays(): Day[] {
    return daysBetween(firstDay(this.month), lastDay(this.month)).filter((d) => this.isRest(d));
  }
}

/**
 * Days in a row ticked, walking back from today. A rest day is stepped over, a missed day stops the count, and
 * today doesn't break the streak while it is still unticked.
 */
export function countStreak(ticks: ReadonlySet<Day>, isRest: (day: Day) => boolean, today: Day): number {
  if (ticks.size === 0) return 0;
  const oldest = [...ticks].reduce((a, b) => (a < b ? a : b));
  let streak = 0;
  for (let day = ticks.has(today) ? today : plusDays(today, -1); day >= oldest; day = plusDays(day, -1)) {
    if (ticks.has(day)) streak++;
    else if (!isRest(day)) break;
  }
  return streak;
}

/** "Is this day a rest day?" across months. */
export function restLookup(months: ListedRoutine[]): (day: Day) => boolean {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  return (day) => byMonth.get(monthOf(day))?.isRest(day) ?? false;
}
