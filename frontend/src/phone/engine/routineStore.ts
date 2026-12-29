import { marks, type Database, type SqlValue } from './database';
import { firstDay, lastDay, monthOf, type Day, type Month, type WeekdayName } from './dates';
import { ListedRoutine } from './routineRules';

/** In plain words: all the SQL for routines on the phone, the twin of JdbcRoutineStore in Java. No rules here. */
export class RoutineStore {
  constructor(private readonly db: Database) {}

  // --- reading ---

  listed(month: Month): ListedRoutine[] {
    return this.queryListed('rm.month = ?', [month]);
  }

  /** Every month these routines were on a list, up to `until`, by routine. */
  history(ids: number[], until: Month): Map<number, ListedRoutine[]> {
    const out = new Map<number, ListedRoutine[]>();
    if (ids.length === 0) return out;
    for (const r of this.queryListed(`rm.routine_id in (${marks(ids)}) and rm.month <= ?`, [...ids, until])) {
      out.set(r.routineId, [...(out.get(r.routineId) ?? []), r]);
    }
    return out;
  }

  private queryListed(where: string, values: SqlValue[]): ListedRoutine[] {
    const singles = this.byRoutine('select routine_id, day from routine_rest_day', []);
    return this.db.all<{ id: number; name: string; month: string; rest_weekdays: string }>(
      `select r.id, r.name, rm.month, rm.rest_weekdays from routine_month rm
       join routine r on r.id = rm.routine_id where ${where} order by rm.month, rm.position, r.id`, ...values,
    ).map((r) => new ListedRoutine(r.id, r.name, r.month,
      new Set(r.rest_weekdays.split(',').filter(Boolean) as WeekdayName[]),
      new Set([...(singles.get(r.id) ?? [])].filter((d) => monthOf(d) === r.month))));
  }

  ticks(from: Day, to: Day): Map<number, Set<Day>> {
    return this.byRoutine('select routine_id, day from routine_check where day between ? and ?', [from, to]);
  }

  ticksIn(month: Month) {
    return this.ticks(firstDay(month), lastDay(month));
  }

  ticksUpTo(ids: number[], until: Day): Map<number, Set<Day>> {
    if (ids.length === 0) return new Map();
    return this.byRoutine(`select routine_id, day from routine_check where routine_id in (${marks(ids)}) and day <= ?`, [...ids, until]);
  }

  private byRoutine(sql: string, values: SqlValue[]): Map<number, Set<Day>> {
    const out = new Map<number, Set<Day>>();
    for (const r of this.db.all<{ routine_id: number; day: string }>(sql, ...values)) {
      if (!out.has(r.routine_id)) out.set(r.routine_id, new Set());
      out.get(r.routine_id)!.add(r.day);
    }
    return out;
  }

  exists(id: number): boolean {
    return this.db.value<number>('select count(*) from routine where id = ?', id)! > 0;
  }

  find(id: number, month: Month): ListedRoutine | undefined {
    return this.listed(month).find((r) => r.routineId === id);
  }

  order(month: Month): number[] {
    return this.db.all<{ routine_id: number }>(
      'select routine_id from routine_month where month = ? order by position, routine_id', month).map((r) => r.routine_id);
  }

  streakPicks(): Set<number> {
    return new Set(this.db.all<{ id: number }>('select id from routine where streak_pick = 1').map((r) => r.id));
  }

  // --- setting a month up ---

  /** undefined when the month isn't set up; otherwise the month it was copied from, or null. */
  plannedFrom(month: Month): Month | null | undefined {
    const rows = this.db.all<{ carried_from: string | null }>('select carried_from from routine_month_plan where month = ?', month);
    return rows.length === 0 ? undefined : rows[0].carried_from;
  }

  latestPlannedBefore(month: Month): Month | null {
    return this.db.value<string>('select month from routine_month_plan where month < ? order by month desc limit 1', month);
  }

  copyList(from: Month, to: Month) {
    this.db.run(`insert into routine_month (routine_id, month, position, rest_weekdays)
      select routine_id, ?, position, rest_weekdays from routine_month where month = ?`, to, from);
  }

  markPlanned(month: Month, from: Month | null) {
    this.db.run('insert into routine_month_plan (month, carried_from) values (?, ?)', month, from);
  }

  // --- changing ---

  /**
   * Routines made on the phone get the numbers -1, -2, -3 …, and the Mac's get 1, 2, 3 …, so the two can never
   * give two different routines the same number. Deleted numbers (kept in sync_stamp) are not used again.
   */
  add(month: Month, name: string) {
    const id = this.db.value<number>(`select min(0, coalesce((select min(id) from routine), 0),
      coalesce((select min(json_extract(key, '$[0]')) from sync_stamp where tbl = 'routine'), 0)) - 1`)!;
    this.db.run('insert into routine (id, name) values (?, ?)', id, name);
    this.db.run(`insert into routine_month (routine_id, month, position) values (?, ?,
      (select coalesce(max(position), 0) + 1 from routine_month where month = ?))`, id, month, month);
  }

  rename(id: number, name: string) {
    this.db.run('update routine set name = ? where id = ?', name, id);
  }

  /** Takes it off the list; deletes it completely once no month and no tick uses it. */
  removeFromMonth(id: number, month: Month) {
    this.db.run('delete from routine_month where routine_id = ? and month = ?', id, month);
    const uses = this.db.value<number>(`select (select count(*) from routine_month where routine_id = ?)
      + (select count(*) from routine_check where routine_id = ?)`, id, id);
    if (uses === 0) this.db.run('delete from routine where id = ?', id);
  }

  saveOrder(month: Month, ids: number[]) {
    ids.forEach((id, i) => this.db.run('update routine_month set position = ? where routine_id = ? and month = ?', i + 1, id, month));
  }

  tick(id: number, day: Day, done: boolean) {
    this.db.run(done ? 'insert or ignore into routine_check (routine_id, day) values (?, ?)'
      : 'delete from routine_check where routine_id = ? and day = ?', id, day);
  }

  saveRestWeekdays(id: number, month: Month, weekdays: WeekdayName[]) {
    this.db.run('update routine_month set rest_weekdays = ? where routine_id = ? and month = ?', weekdays.join(','), id, month);
  }

  restDay(id: number, day: Day, rest: boolean) {
    this.db.run(rest ? 'insert or ignore into routine_rest_day (routine_id, day) values (?, ?)'
      : 'delete from routine_rest_day where routine_id = ? and day = ?', id, day);
  }

  saveStreakPicks(ids: number[]) {
    this.db.run('update routine set streak_pick = 0 where streak_pick = 1');
    if (ids.length > 0) this.db.run(`update routine set streak_pick = 1 where id in (${marks(ids)})`, ...ids);
  }
}
