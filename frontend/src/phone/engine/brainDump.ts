import type { BrainDumpEntry } from '../../api';
import type { Database, Row, SqlValue } from './database';
import type { Day, Moment } from './dates';
import { RuleError } from './errors';
import { nextId } from './ids';

/** In plain words: writing a thought down and reading a day's thoughts, the twin of BrainDumpService in Java. */
export class BrainDump {
  constructor(private readonly db: Database, private readonly now: () => Moment) {}

  /** Everything written on that day, whatever happened to it since, oldest first. */
  writtenOn(day: Day): BrainDumpEntry[] {
    // Within one minute the number decides, without its sign: the phone counts -1, -2, …
    return this.query("created_at like ? || 'T%' order by created_at, abs(id)", day);
  }

  inboxCount(): { inbox: number } {
    return { inbox: this.db.value<number>("select count(*) from brain_dump_entry where status = 'NEW'")! };
  }

  capture(text: string | null | undefined): BrainDumpEntry {
    if (!text?.trim()) throw new RuleError('Write something first');
    const id = nextId(this.db, 'brain_dump_entry');
    this.db.run('insert into brain_dump_entry (id, text, created_at) values (?, ?, ?)', id, text.trim(), this.now().slice(0, 16));
    return this.query('id = ?', id)[0];
  }

  private query(where: string, ...values: SqlValue[]): BrainDumpEntry[] {
    return this.db.all<Row>(`select id, text, created_at as "createdAt", status, task_id as "taskId", goal_id as "goalId",
      resolved_on as "resolvedOn" from brain_dump_entry where ${where}`, ...values) as unknown as BrainDumpEntry[];
  }
}
