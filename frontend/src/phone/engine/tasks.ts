import type { Move, Task } from '../../api';
import { monthOf, type Day, type Month } from './dates';
import { mondayOf, monthOfWeek, parseMonth, weekOf } from './calendar';
import { RuleError } from './errors';
import type { Priorities } from './priorities';
import { END, taskView, type TaskKind, type TaskRow, type TaskStatus, type TaskStore } from './taskStore';

export type NewTask = {
  title?: string | null; milestoneId?: number | null; lifeAreaId?: number | null; planMonth?: string | null;
  plannedDate?: Day | null; kind?: TaskKind | null;
};
export type TaskPatch = { title?: string | null; notes?: string | null; status?: TaskStatus | null; planMonth?: string | null; kind?: TaskKind | null };

/**
 * In plain words: the life of a task on the phone: made, edited, moved to a day, a week or the month list, deleted.
 * The same rules and messages as Task, TaskService and TaskMoveService in Java.
 */
export class Tasks {
  constructor(private readonly store: TaskStore, private readonly priorities: Priorities, private readonly today: () => Day) {}

  /** Onto a day when one is given, otherwise into the month list. */
  create(n: NewTask): Task {
    const title = requireTitle(n.title);
    let planMonth = n.planMonth?.trim() ? parseMonth(n.planMonth) : null;
    if (!planMonth && !n.plannedDate) planMonth = monthOf(this.today());
    const task: TaskRow = {
      id: this.store.nextId(), title, notes: null, status: 'OPEN', milestoneId: n.milestoneId ?? null, lifeAreaId: n.lifeAreaId ?? null,
      planMonth, plannedWeek: null, plannedDate: null, doneDate: null, monthGoalId: null, kind: 'TASK',
      sortOrder: n.milestoneId ? this.store.countInMilestone(n.milestoneId) : 0, dayOrder: END,
      listOrder: this.store.nextListOrder(), // like writing on the next free line of the notebook
    };
    if (n.plannedDate) planForDay(task, n.plannedDate);
    if (n.kind) setKind(task, n.kind);
    this.store.insert(task);
    return taskView(task);
  }

  /** Changes only the fields that were sent. */
  update(id: number, patch: TaskPatch): Task {
    const task = this.store.get(id);
    if (patch.title != null) task.title = requireTitle(patch.title);
    if (patch.notes != null) task.notes = patch.notes.trim() || null;
    if (patch.status) {
      task.status = patch.status;
      task.doneDate = patch.status === 'DONE' ? this.today() : null;
    }
    if (patch.planMonth != null) task.planMonth = patch.planMonth.trim() ? parseMonth(patch.planMonth) : null;
    if (patch.kind && patch.kind !== task.kind) {
      setKind(task, patch.kind);
      if (task.kind === 'ACTIVITY') this.priorities.keepOnlyIn(id, null, null); // an activity is never a priority
    }
    return this.saved(task);
  }

  delete(id: number) {
    this.store.delete(this.store.get(id).id);
  }

  // --- moving: only ever because the owner asked ---

  move(id: number, move: Move): Task {
    switch (move.to) {
      case 'DAY':
        if (!move.date) throw new RuleError('Pick a day');
        return this.toDay(id, move.date);
      case 'WEEK': return this.toWeek(id, move.week);
      case 'UNPLAN_DAY': return this.offDay(id);
      case 'BACKLOG': return this.toMonth(id, monthOf(this.today()));
      case 'MONTH': return this.toMonth(id, parseMonth(move.month));
      default: throw new RuleError(`Unknown move: ${(move as { to: string }).to}`);
    }
  }

  /** Onto a day. Its week and month follow the day. */
  toDay(id: number, day: Day): Task {
    const task = this.store.get(id);
    planForDay(task, day);
    this.priorities.keepOnlyIn(id, task.plannedWeek, day);
    return this.saved(task);
  }

  /** Into a week. Its day is kept only if it falls inside that week. */
  private toWeek(id: number, week: string): Task {
    mondayOf(week); // refuses a week that doesn't exist
    const task = this.store.get(id);
    requireTask(task, 'go into a week');
    task.plannedWeek = week;
    if (task.plannedDate && weekOf(task.plannedDate) !== week) task.plannedDate = null;
    task.planMonth = monthOfWeek(week);
    this.priorities.keepOnlyIn(id, week, task.plannedDate);
    return this.saved(task);
  }

  private offDay(id: number): Task {
    const task = this.store.get(id);
    requireTask(task, 'leave its day');
    task.plannedDate = null;
    this.priorities.keepOnlyIn(id, task.plannedWeek, null);
    return this.saved(task);
  }

  /** Back to the month list. A task from an earlier month comes forward and joins the end of the list. */
  private toMonth(id: number, month: Month): Task {
    const task = this.store.get(id);
    requireTask(task, 'go to the month list');
    task.plannedWeek = null;
    task.plannedDate = null;
    if (!task.planMonth || task.planMonth < month) {
      task.planMonth = month;
      task.listOrder = this.store.nextListOrder();
    }
    this.priorities.keepOnlyIn(id, null, null);
    return this.saved(task);
  }

  private saved(task: TaskRow): Task {
    this.store.save(task);
    return taskView(task);
  }
}

function planForDay(task: TaskRow, day: Day) {
  if (day !== task.plannedDate) task.dayOrder = END;
  task.plannedDate = day;
  task.plannedWeek = weekOf(day);
  task.planMonth = monthOfWeek(task.plannedWeek);
}

/** An activity must sit on a day, and a goal's step stays a task. */
function setKind(task: TaskRow, kind: TaskKind) {
  if (kind === 'ACTIVITY' && !task.plannedDate) throw new RuleError('Only a task planned on a day can become a day-to-day activity');
  if (kind === 'ACTIVITY' && (task.milestoneId !== null || task.monthGoalId !== null)) {
    throw new RuleError("A goal's task can't become a day-to-day activity");
  }
  task.kind = kind;
}

function requireTask(task: TaskRow, move: string) {
  if (task.kind === 'ACTIVITY') throw new RuleError(`A day-to-day activity stays on a day, so it can't ${move}`);
}

function requireTitle(title: string | null | undefined): string {
  if (!title?.trim()) throw new RuleError('Title is required');
  return title.trim();
}
