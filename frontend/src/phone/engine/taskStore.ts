import type { Task, TaskKind, TaskStatus } from '../../api';
import type { Database, Row, SqlValue } from './database';
import type { Day, Month } from './dates';
import type { Week } from './calendar';
import { RuleError } from './errors';
import { nextId } from './ids';

/** The "last place" position for a task new to a day, so it shows at the bottom until it is dragged. */
export const END = 1_000_000;

/** One line of the `task` table, as the rules work with it. */
export type TaskRow = Task & { sortOrder: number; dayOrder: number; listOrder: number };

/** Column names, by field. Every field of a TaskRow is saved through this list. */
const COLUMNS: Record<keyof TaskRow, string> = {
  id: 'id', title: 'title', notes: 'notes', status: 'status', milestoneId: 'milestone_id', lifeAreaId: 'life_area_id',
  planMonth: 'plan_month', plannedWeek: 'planned_week', plannedDate: 'planned_date', doneDate: 'done_date',
  monthGoalId: 'month_goal_id', kind: 'kind', sortOrder: 'sort_order', dayOrder: 'day_order', listOrder: 'list_order',
};
const FIELDS = Object.keys(COLUMNS) as (keyof TaskRow)[];

/** In plain words: all the SQL for tasks on the phone, the twin of TaskRepository in Java. No rules here. */
export class TaskStore {
  constructor(private readonly db: Database) {}

  /** The task with this id, or a clear "Task 42 not found" error. */
  get(id: number): TaskRow {
    const [task] = this.query('id = ?', 'id', id);
    if (!task) throw new RuleError(`Task ${id} not found`, 404);
    return task;
  }

  byDay(day: Day): TaskRow[] {
    return this.query("planned_date = ? and status <> 'DROPPED'", 'day_order, list_order, id', day);
  }

  /** A week's planned tasks (not its day-to-day activities). */
  byWeek(week: Week): TaskRow[] {
    return this.query("planned_week = ? and status <> 'DROPPED' and kind = 'TASK'", 'planned_date, day_order, list_order, id', week);
  }

  /** The month's numbered Backlog Tasks List, cancelled tasks included. */
  monthList(month: Month): TaskRow[] {
    return this.query("plan_month = ? and kind = 'TASK'", 'list_order, id', month);
  }

  /** Not-done tasks from `from` up to the day before `before` that were not a top 3 on their day. */
  unfinishedOther(from: Day, before: Day): TaskRow[] {
    return this.query(`planned_date >= ? and planned_date < ? and status in ('OPEN', 'IN_PROGRESS') and kind = 'TASK'
      and not exists (select 1 from day_priority dp where dp.task_id = task.id and dp.day = task.planned_date)`,
    'planned_date, day_order, list_order, id', from, before);
  }

  private query(where: string, order: string, ...values: SqlValue[]): TaskRow[] {
    const columns = FIELDS.map((f) => `${COLUMNS[f]} as "${f}"`).join(', ');
    return this.db.all<Row>(`select ${columns} from task where ${where} order by ${order}`, ...values) as unknown as TaskRow[];
  }

  countInMilestone(milestoneId: number): number {
    return this.db.value<number>('select count(*) from task where milestone_id = ?', milestoneId)!;
  }

  /** The next free line number for a Backlog Tasks List. */
  nextListOrder(): number {
    return this.db.value<number>('select coalesce(max(list_order), 0) + 1 from task')!;
  }

  nextId(): number {
    return nextId(this.db, 'task');
  }

  insert(task: TaskRow) {
    this.db.run(`insert into task (${FIELDS.map((f) => COLUMNS[f]).join(', ')}) values (${FIELDS.map(() => '?').join(', ')})`,
      ...FIELDS.map((f) => task[f]));
  }

  save(task: TaskRow) {
    this.db.run(`update task set ${FIELDS.map((f) => `${COLUMNS[f]} = ?`).join(', ')} where id = ?`, ...FIELDS.map((f) => task[f]), task.id);
  }

  delete(id: number) {
    this.db.run('delete from task where id = ?', id);
  }
}

/** The task as the screens receive it: without the ordering numbers. */
export function taskView({ sortOrder: _sort, dayOrder: _day, listOrder: _list, ...view }: TaskRow): Task {
  return view;
}

export type { TaskKind, TaskStatus };
