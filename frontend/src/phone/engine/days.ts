import type { DayView, NewPriority } from '../../api';
import { mondayOf, weekOf } from './calendar';
import type { Database } from './database';
import type { Day, Moment } from './dates';
import { RuleError } from './errors';
import { DAY_LIMIT, type Priorities } from './priorities';
import type { Tasks } from './tasks';
import { taskView, type TaskRow, type TaskStore } from './taskStore';

const MAX_STARS = 5;
const MAX_NOTE = 280;

/**
 * In plain words: the Today page's day on the phone: its tasks, its top 3, their order, the stars and the one line.
 * The same rules and messages as PlanningViewService.day, PriorityService and ReflectionService in Java.
 */
export class Days {
  constructor(
    private readonly db: Database,
    private readonly store: TaskStore,
    private readonly tasks: Tasks,
    private readonly priorities: Priorities,
    private readonly now: () => Moment,
  ) {}

  private today(): Day {
    return this.now().slice(0, 10);
  }

  view(day: Day): DayView {
    const week = weekOf(day);
    const onDay = this.store.byDay(day);
    const inWeek = this.store.byWeek(week);
    return {
      date: day, week, today: day === this.today(), tasks: onDay.map(taskView),
      priorities: present(this.priorities.forDay(day), onDay).map((t) => t.id),
      weekPriorities: present(this.priorities.forWeek(week), inWeek).map(taskView),
      rating: this.db.value<number>('select stars from day_rating where day = ?', day),
      note: this.db.value<string>('select text from day_note where day = ?', day),
      // Earlier days of this same week only
      carryForward: this.store.unfinishedOther(mondayOf(week), day).map(taskView),
      listNumbers: this.listNumbers(onDay),
    };
  }

  /** Each task's number on its own month's Backlog Tasks List. */
  private listNumbers(onDay: TaskRow[]): Record<number, number> {
    const numbers: Record<number, number> = {};
    const wanted = new Set(onDay.map((t) => t.id));
    const months = new Set(onDay.filter((t) => t.kind === 'TASK' && t.planMonth).map((t) => t.planMonth!));
    for (const month of months) {
      this.store.monthList(month).forEach((t, i) => { if (wanted.has(t.id)) numbers[t.id] = i + 1; });
    }
    return numbers;
  }

  // --- top 3 and order ---

  /** Sets the top 3. A chosen task that isn't on the day yet is moved onto it first. */
  setPriorities(day: Day, taskIds: number[] | null | undefined): DayView {
    const ids = [...new Set(taskIds ?? [])];
    if (ids.length > DAY_LIMIT) throw new RuleError(`Pick at most ${DAY_LIMIT} priorities for a day`);
    for (const id of ids) {
      const task = this.store.get(id);
      if (task.kind === 'ACTIVITY') throw new RuleError("A day-to-day activity can't be a top 3 priority");
      if (task.plannedDate !== day) this.tasks.toDay(id, day);
    }
    this.priorities.setDay(day, ids);
    return this.view(day);
  }

  /** "+ Add Priority": a new task that is one of the top 3, and also joins its month's Backlog Tasks List. */
  addPriority(day: Day, title: string | null | undefined): NewPriority {
    const top = this.priorities.forDay(day);
    if (top.length >= DAY_LIMIT) throw new RuleError('The Top 3 is full. Take one out first.');
    const task = this.tasks.create({ title, plannedDate: day });
    this.priorities.setDay(day, [...top, task.id]);
    const month = task.planMonth!;
    return { task, listNumber: this.store.monthList(month).findIndex((t) => t.id === task.id) + 1, month, day: this.view(day) };
  }

  /** Saves the dragged order: the first id gets position 0. Tasks left out keep their old position. */
  setOrder(day: Day, taskIds: number[] | null | undefined): DayView {
    const onDay = new Map(this.store.byDay(day).map((t) => [t.id, t]));
    [...new Set(taskIds ?? [])].forEach((id, position) => {
      const task = onDay.get(id);
      if (!task) throw new RuleError(`Task ${id} isn't planned for ${day}`);
      this.store.save({ ...task, dayOrder: position });
    });
    return this.view(day);
  }

  // --- how was your day ---

  rate(day: Day, stars: number | null | undefined): DayView {
    this.requireStarted(day, 'You can rate a day once it has started');
    if (stars == null) {
      this.db.run('delete from day_rating where day = ?', day);
    } else {
      if (stars < 1 || stars > MAX_STARS) throw new RuleError(`Pick 1 to ${MAX_STARS} stars`);
      this.db.run(`insert into day_rating (day, stars, rated_at) values (?, ?, ?)
        on conflict (day) do update set stars = excluded.stars, rated_at = excluded.rated_at`, day, stars, this.now());
    }
    return this.view(day);
  }

  /** Saves the one line about a day; blank text clears it. */
  note(day: Day, text: string | null | undefined): DayView {
    this.requireStarted(day, 'You can write about a day once it has started');
    const clean = (text ?? '').trim().replace(/\s+/g, ' ');
    if (!clean) {
      this.db.run('delete from day_note where day = ?', day);
    } else {
      if (clean.length > MAX_NOTE) throw new RuleError(`Keep it to one line (${MAX_NOTE} characters at most)`);
      this.db.run(`insert into day_note (day, text, updated_at) values (?, ?, ?)
        on conflict (day) do update set text = excluded.text, updated_at = excluded.updated_at`, day, clean, this.now());
    }
    return this.view(day);
  }

  private requireStarted(day: Day, message: string) {
    if (day > this.today()) throw new RuleError(message);
  }
}

/** The priority tasks that are still in the list, in their priority order. */
function present(ids: number[], list: TaskRow[]): TaskRow[] {
  const byId = new Map(list.map((t) => [t.id, t]));
  return ids.map((id) => byId.get(id)).filter((t): t is TaskRow => !!t);
}
