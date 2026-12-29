import type { HealthDay, HealthItem, HealthLog, HealthTargets } from '../../api';
import type { Database, Row } from './database';
import { WEEKDAYS, weekdayOf, type Day } from './dates';
import { RuleError } from './errors';

/** Used until the owner saves her own targets (HealthTargets.DEFAULTS in Java). */
const DEFAULTS: HealthTargets = {
  waterGlasses: 10, glassMl: 250, wakeBy: '06:30', sleepBy: '23:00', caloriesMax: 1800, proteinMin: 90, stepsMin: 8000,
  weighInDay: 'SATURDAY', goalWeight: null, hidden: [],
};
const EMPTY: HealthLog = { water: 0, wake: null, sleep: null, calories: null, protein: null, steps: null, weight: null };

/**
 * In plain words: Today's Health on the phone: the day's numbers, the targets, and which goals are met. The same
 * rules and messages as HealthService, HealthLog, HealthTargets, Check and GoalCheck in Java.
 */
export class Health {
  constructor(private readonly db: Database, private readonly today: () => Day) {}

  day(day: Day): HealthDay {
    const log = this.log(day);
    const targets = this.targetsOn(day);
    const [last] = this.db.all<{ day: string; kg: number }>(`select day, weight_kg as kg from health_day
      where weight_kg is not null and day < ? order by day desc limit 1`, day);
    return { day, log, targets, met: met(log, targets), lastWeight: last ?? null, weighInDay: weekdayOf(day) === targets.weighInDay };
  }

  private log(day: Day): HealthLog {
    const [row] = this.db.all<Row>(`select water_glasses as water, wake_time as wake, sleep_time as sleep, calories,
      protein_g as protein, steps, weight_kg as weight from health_day where day = ?`, day);
    return (row as unknown as HealthLog | undefined) ?? EMPTY;
  }

  save(day: Day, input: Partial<HealthLog>): HealthDay {
    const log = checkedLog(input);
    this.db.run(`insert into health_day (day, water_glasses, wake_time, sleep_time, calories, protein_g, steps, weight_kg)
      values (?, ?, ?, ?, ?, ?, ?, ?)
      on conflict (day) do update set water_glasses = excluded.water_glasses, wake_time = excluded.wake_time,
        sleep_time = excluded.sleep_time, calories = excluded.calories, protein_g = excluded.protein_g,
        steps = excluded.steps, weight_kg = excluded.weight_kg`,
    day, log.water, log.wake, log.sleep, log.calories, log.protein, log.steps, log.weight);
    return this.day(day);
  }

  targets(): HealthTargets {
    return this.targetsOn(this.today());
  }

  /** The newest targets saved on or before this day, so past days keep the targets they had. */
  private targetsOn(day: Day): HealthTargets {
    const [r] = this.db.all('select * from health_targets where from_day <= ? order by from_day desc limit 1', day);
    if (!r) return DEFAULTS;
    return {
      waterGlasses: r.water_glasses as number, glassMl: r.glass_ml as number, wakeBy: r.wake_by as string, sleepBy: r.sleep_by as string,
      caloriesMax: r.calories_max as number, proteinMin: r.protein_min_g as number, stepsMin: r.steps_min as number,
      weighInDay: WEEKDAYS[(r.weigh_in_day as number) - 1], goalWeight: r.goal_weight_kg as number | null,
      hidden: (r.hidden as string).split(',').filter(Boolean) as HealthItem[],
    };
  }

  /** New targets start today. */
  saveTargets(input: HealthTargets): HealthTargets {
    const t = checkedTargets(input);
    this.db.run(`insert into health_targets (from_day, water_glasses, glass_ml, wake_by, sleep_by, calories_max,
        protein_min_g, steps_min, weigh_in_day, goal_weight_kg, hidden) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict (from_day) do update set water_glasses = excluded.water_glasses, glass_ml = excluded.glass_ml,
        wake_by = excluded.wake_by, sleep_by = excluded.sleep_by, calories_max = excluded.calories_max,
        protein_min_g = excluded.protein_min_g, steps_min = excluded.steps_min, weigh_in_day = excluded.weigh_in_day,
        goal_weight_kg = excluded.goal_weight_kg, hidden = excluded.hidden`,
    this.today(), t.waterGlasses, t.glassMl, t.wakeBy, t.sleepBy, t.caloriesMax, t.proteinMin, t.stepsMin,
    WEEKDAYS.indexOf(t.weighInDay) + 1, t.goalWeight, t.hidden.join(','));
    return t;
  }
}

// --- which goals are met (GoalCheck.java); an empty value never counts as met ---

function met(log: HealthLog, t: HealthTargets): HealthDay['met'] {
  return {
    water: log.water >= t.waterGlasses,
    wake: log.wake !== null && log.wake <= t.wakeBy,
    sleep: log.sleep !== null && minutesAfterNoon(log.sleep) <= minutesAfterNoon(t.sleepBy),
    calories: log.calories !== null && log.calories > 0 && log.calories <= t.caloriesMax,
    protein: log.protein !== null && log.protein >= t.proteinMin,
    steps: log.steps !== null && log.steps >= t.stepsMin,
  };
}

/** Bedtimes cross midnight, so they are compared on a clock that starts at noon: 00:30 is later than 23:00. */
function minutesAfterNoon(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h * 60 + m + 12 * 60) % (24 * 60);
}

// --- checks on what was typed (Check.java) ---

function checkedLog(i: Partial<HealthLog>): HealthLog {
  const water = i.water ?? 0;
  range('Water', water, 0, 30);
  const wake = time('Wake-up time', i.wake);
  const sleep = time('Sleep time', i.sleep);
  range('Total calories', i.calories, 0, 20_000);
  range('Protein intake', i.protein, 0, 1_000);
  range('Total steps count', i.steps, 0, 200_000);
  if (i.weight != null && (i.weight < 20 || i.weight > 400)) throw new RuleError('Weight must be between 20 and 400 kg');
  return { water, wake, sleep, calories: i.calories ?? null, protein: i.protein ?? null, steps: i.steps ?? null, weight: i.weight ?? null };
}

function checkedTargets(i: HealthTargets): HealthTargets {
  if (i.goalWeight !== null && (i.goalWeight <= 0 || i.goalWeight > 400)) throw new RuleError('Goal weight must be between 1 and 400 kg');
  range('Water glasses a day', i.waterGlasses, 1, 20);
  range('Glass size', i.glassMl, 50, 1000);
  const wakeBy = needed('Wake up by', time('Wake up by', i.wakeBy));
  const sleepBy = needed('Sleep by', time('Sleep by', i.sleepBy));
  range('Total calories', i.caloriesMax, 500, 10_000);
  range('Protein intake', i.proteinMin, 0, 500);
  range('Total steps count', i.stepsMin, 0, 100_000);
  if (!i.weighInDay) throw new RuleError('Pick a weigh-in day');
  return { ...i, wakeBy, sleepBy, hidden: [...new Set(i.hidden)].sort() };
}

function range(name: string, value: number | null | undefined, min: number, max: number) {
  if (value != null && (value < min || value > max)) throw new RuleError(`${name} must be between ${min} and ${max}`);
}

/** The time as "HH:mm", or null for blank. */
function time(name: string, text: string | null | undefined): string | null {
  if (!text?.trim()) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(text.trim())) throw new RuleError(`${name} must be a time such as 06:30`);
  return text.trim().slice(0, 5);
}

function needed(name: string, value: string | null): string {
  if (value === null) throw new RuleError(`${name} needs a time`);
  return value;
}
