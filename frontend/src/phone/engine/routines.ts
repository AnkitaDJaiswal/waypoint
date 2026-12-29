import type { DayCount, RoutineMonth, RoutineRow } from '../../api';
import { daysBetween, firstDay, lastDay, monthOf, plusMonths, WEEKDAYS, weekdayOf, type Day, type Month, type WeekdayName } from './dates';
import { RuleError } from './errors';
import { countStreak, restLookup, Tally, type ListedRoutine } from './routineRules';
import type { RoutineStore } from './routineStore';

const NO_TICKS: ReadonlySet<Day> = new Set();
const MAX_STREAK_PICKS = 3;

/**
 * In plain words: the Daily Routines page on the phone: builds the month and makes every change, with the same
 * rules and the same messages as RoutineMonthReader, RoutineMonthSetup and RoutineCommands in Java.
 */
export class Routines {
  constructor(
    private readonly store: RoutineStore,
    private readonly today: () => Day,
    /** Marks a change as made by Waypoint, not by the owner (see AutomaticChanges in Java). */
    private readonly automatically: (change: () => void) => void,
  ) {}

  // --- reading ---

  month(month: Month): RoutineMonth {
    const carriedFrom = this.ensure(month);
    const today = this.today();
    const [first, last] = [firstDay(month), lastDay(month)];
    const soFar = today < last ? today : last;
    const listed = this.store.listed(month);
    const ticks = this.store.ticks(first, last);
    const lastMonth = this.finalScores(plusMonths(month, -1), today);
    const streaks = this.streaks(listed.map((r) => r.routineId), today);
    const picks = this.store.streakPicks();

    let soFarTotal = Tally.NONE;
    let monthTotal = Tally.NONE;
    const routines = listed.map((r): RoutineRow => {
      const ticked = ticks.get(r.routineId) ?? NO_TICKS;
      const upToToday = r.tally(ticked, first, soFar);
      const wholeMonth = new Tally(upToToday.done, r.countedDays(first, last, ticked).length);
      soFarTotal = soFarTotal.plus(upToToday);
      monthTotal = monthTotal.plus(wholeMonth);
      return {
        id: r.routineId, name: r.name, checks: [...ticked].sort(), restDays: r.allRestDays, restWeekdays: r.restWeekdays,
        done: upToToday.done, possible: upToToday.possible, rate: upToToday.rate,
        eligible: wholeMonth.possible, monthRate: wholeMonth.rate,
        previousRate: lastMonth.get(r.routineId)?.rate ?? null,
        streak: streaks.get(r.routineId) ?? 0, streakPick: picks.has(r.routineId),
      };
    });
    return {
      month, today, days: daysBetween(first, last), routines,
      done: soFarTotal.done, possible: soFarTotal.possible, rate: soFarTotal.rate,
      eligible: monthTotal.possible, monthRate: monthTotal.rate,
      previousRate: [...lastMonth.values()].reduce((a, b) => a.plus(b), Tally.NONE).rate,
      carriedFrom, dayCounts: daysBetween(first, last).map((d) => dayCount(d, listed, ticks)),
    };
  }

  /** Copies the latest earlier month's list the first time a month is opened. */
  private ensure(month: Month): Month | null {
    const planned = this.store.plannedFrom(month);
    if (planned !== undefined) return planned;
    const from = this.store.latestPlannedBefore(month);
    this.automatically(() => {
      if (from) this.store.copyList(from, month);
      this.store.markPlanned(month, from);
    });
    return from;
  }

  private finalScores(month: Month, today: Day): Map<number, Tally> {
    const ticks = this.store.ticksIn(month);
    return new Map(this.store.listed(month).map((r) =>
      [r.routineId, r.tally(ticks.get(r.routineId) ?? NO_TICKS, firstDay(month), today)]));
  }

  private streaks(ids: number[], today: Day): Map<number, number> {
    const history = this.store.history(ids, monthOf(today));
    const ticks = this.store.ticksUpTo(ids, today);
    return new Map(ids.map((id) => [id, countStreak(ticks.get(id) ?? NO_TICKS, restLookup(history.get(id) ?? []), today)]));
  }

  // --- changing ---

  add(month: Month, name: string | null | undefined): RoutineMonth {
    this.ensure(month);
    this.store.add(month, requireName(name));
    return this.month(month);
  }

  rename(id: number, name: string | null | undefined) {
    this.requireRoutine(id);
    this.store.rename(id, requireName(name));
  }

  remove(month: Month, id: number): RoutineMonth {
    this.store.removeFromMonth(id, month);
    this.store.saveOrder(month, this.store.order(month)); // close the gap: 1, 2, 3 …
    return this.month(month);
  }

  reorder(month: Month, ids: number[] | null | undefined): RoutineMonth {
    const current = this.store.order(month);
    if (!ids || ids.length !== current.length || !sameMembers(ids, current)) {
      throw new RuleError('The new order must list every routine of the month once');
    }
    this.store.saveOrder(month, ids);
    return this.month(month);
  }

  chooseStreaks(month: Month, ids: number[] | null | undefined): RoutineMonth {
    const picks = [...new Set(ids ?? [])];
    if (picks.length > MAX_STREAK_PICKS) throw new RuleError(`Choose up to ${MAX_STREAK_PICKS} routines for My Streaks`);
    const listed = new Set(this.store.order(month));
    if (!picks.every((id) => listed.has(id))) throw new RuleError("Only routines on this month's list can be chosen");
    this.store.saveStreakPicks(picks);
    return this.month(month);
  }

  check(id: number, day: Day, done: boolean) {
    this.requireListed(id, day);
    if (day > this.today()) throw new RuleError("You can't tick a day that hasn't happened yet");
    this.store.tick(id, day, done);
  }

  setRestWeekdays(month: Month, id: number, weekdays: WeekdayName[] | null | undefined): RoutineMonth {
    this.requireListed(id, firstDay(month));
    this.store.saveRestWeekdays(id, month, WEEKDAYS.filter((d) => weekdays?.includes(d)));
    return this.month(month);
  }

  setRestDay(id: number, day: Day, rest: boolean): RoutineMonth {
    if (this.requireListed(id, day).isWeeklyRest(day)) {
      const name = weekdayOf(day);
      throw new RuleError(`Every ${name[0]}${name.slice(1).toLowerCase()} is already a rest day for this routine. `
        + 'Change it in its Rest Days menu.');
    }
    this.store.restDay(id, day, rest);
    return this.month(monthOf(day));
  }

  // --- checks ---

  private requireListed(id: number, day: Day): ListedRoutine {
    this.requireRoutine(id);
    const listed = this.store.find(id, monthOf(day));
    if (!listed) throw new RuleError("This routine is not on that month's list");
    return listed;
  }

  private requireRoutine(id: number) {
    if (!this.store.exists(id)) throw new RuleError(`Routine ${id} not found`, 404);
  }
}

/** One day's score. A routine resting that day doesn't count, unless it was ticked anyway. */
function dayCount(day: Day, listed: ListedRoutine[], ticks: Map<number, Set<Day>>): DayCount {
  const counting = listed.filter((r) => r.counts(day, ticks.get(r.routineId) ?? NO_TICKS));
  return {
    day,
    done: counting.filter((r) => ticks.get(r.routineId)?.has(day)).length,
    counted: counting.length,
    restingIds: listed.filter((r) => !counting.includes(r)).map((r) => r.routineId),
  };
}

function requireName(name: string | null | undefined): string {
  if (!name || !name.trim()) throw new RuleError('Name is required');
  return name.trim();
}

function sameMembers(a: number[], b: number[]) {
  const [x, y] = [new Set(a), new Set(b)];
  return x.size === y.size && [...x].every((v) => y.has(v));
}
