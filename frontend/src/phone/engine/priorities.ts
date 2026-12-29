import type { Database } from './database';
import type { Day } from './dates';
import type { Week } from './calendar';

export const WEEK_LIMIT = 5;
export const DAY_LIMIT = 3;

/** In plain words: the shelf for the week's top 5 and the day's top 3, the twin of Priorities.java. Only stores lists. */
export class Priorities {
  constructor(private readonly db: Database) {}

  forWeek(week: Week): number[] {
    return this.ids('select task_id from week_priority where week = ? order by position, task_id limit ?', week, WEEK_LIMIT);
  }

  forDay(day: Day): number[] {
    return this.ids('select task_id from day_priority where day = ? order by position, task_id limit ?', day, DAY_LIMIT);
  }

  private ids(sql: string, period: string, limit: number): number[] {
    return this.db.all<{ task_id: number }>(sql, period, limit).map((r) => r.task_id);
  }

  /** Replaces the day's list with these ids, in this order. */
  setDay(day: Day, taskIds: number[]) {
    this.db.run('delete from day_priority where day = ?', day);
    taskIds.forEach((id, i) => this.db.run('insert into day_priority (day, task_id, position) values (?, ?, ?)', day, id, i + 1));
  }

  /** After a move, takes the task off every list it no longer belongs to (null = off every week's or day's list). */
  keepOnlyIn(taskId: number, week: Week | null, day: Day | null) {
    this.db.run('delete from week_priority where task_id = ? and (? is null or week <> ?)', taskId, week, week);
    this.db.run('delete from day_priority where task_id = ? and (? is null or day <> ?)', taskId, day, day);
  }
}
