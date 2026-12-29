import type { Database as SqlJs, SqlJsStatic, SqlValue } from 'sql.js';

export type { SqlValue };
export type Row = Record<string, SqlValue>;

/**
 * In plain words: the SQLite database inside the phone. It is the same kind of database as on the Mac, running in
 * memory; `bytes()` gives the whole file so it can be kept in the phone's storage.
 */
export class Database {
  private readonly db: SqlJs;

  constructor(sql: SqlJsStatic, saved: Uint8Array | null) {
    this.db = new sql.Database(saved);
    this.checkLinks();
  }

  /** SQLite forgets this setting when the file is opened again, and `export()` does exactly that. */
  private checkLinks() {
    this.db.run('PRAGMA foreign_keys = ON');
  }

  all<T extends Row = Row>(sql: string, ...values: SqlValue[]): T[] {
    const statement = this.db.prepare(sql, values);
    try {
      const rows: T[] = [];
      while (statement.step()) rows.push(statement.getAsObject() as T);
      return rows;
    } finally {
      statement.free();
    }
  }

  /** The first column of the first row, or null. */
  value<T extends SqlValue>(sql: string, ...values: SqlValue[]): T | null {
    const row = this.all(sql, ...values)[0];
    return row ? (Object.values(row)[0] as T) : null;
  }

  /** Runs one change and returns how many rows it touched. */
  run(sql: string, ...values: SqlValue[]): number {
    this.db.run(sql, values);
    return this.db.getRowsModified();
  }

  /** Runs a whole file of SQL. */
  script(sql: string) {
    this.db.exec(sql);
  }

  /** All of the work is saved, or (when something fails) none of it. */
  transaction<T>(work: () => T): T {
    this.db.run('BEGIN');
    try {
      const result = work();
      this.db.run('COMMIT');
      return result;
    } catch (e) {
      this.db.run('ROLLBACK');
      throw e;
    }
  }

  bytes(): Uint8Array {
    const file = this.db.export();
    this.checkLinks();
    return file;
  }

  close() {
    this.db.close();
  }
}

/** "?, ?, ?" for a list of values. */
export const marks = (values: readonly unknown[]) => values.map(() => '?').join(', ');
