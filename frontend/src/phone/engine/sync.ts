import type { Database, Row, SqlValue } from './database';
import { RuleError } from './errors';
import { SCHEMA } from './migrations';

/**
 * In plain words: the phone's half of syncing with the Mac, the twin of the phonesync module in Java.
 * Triggers stamp every change with its time. The sync file holds every row with its time, plus what was deleted.
 * When a file comes in, the later change wins, row by row; on an exact tie the Mac's version is taken, so both
 * devices always end up the same. shared-tests/sync.json checks both sides.
 */

/** Synced tables, parents before the tables that point to them (the same list as SyncTable.java). */
const TABLES = ['life_area', 'routine', 'routine_month', 'routine_check', 'routine_rest_day', 'routine_month_plan',
  'goal', 'milestone', 'task', 'week_priority', 'day_priority', 'day_rating', 'day_note',
  'health_day', 'health_targets', 'brain_dump_entry', 'activity_day'];
/** Every new database starts with these rows, so they don't mean that the owner has put something in. */
const STARTS_FILLED = ['life_area'];

export type SyncTables = Record<string, {
  rows: { at: string; values: Row }[];
  deleted: { at: string; key: SqlValue[] }[];
}>;
export type SyncFile = {
  app: 'waypoint-sync';
  format: 1;
  from: 'iphone' | 'mac';
  /** True while the phone only holds sample data; the Mac never brings such a file in. */
  sample: boolean;
  schema: number;
  exportedAt: string;
  tables: SyncTables;
};
type Table = { name: string; columns: string[]; key: string[]; parents: { column: string; table: string; target: string }[] };

export class Sync {
  private readonly tables: Table[];

  constructor(private readonly db: Database) {
    this.tables = TABLES.map((name) => this.describe(name));
    this.createTriggers();
  }

  private describe(name: string): Table {
    const info = this.db.all<{ name: string; pk: number }>('select name, pk from pragma_table_info(?) order by cid', name);
    return {
      name,
      columns: info.map((c) => c.name),
      key: info.filter((c) => c.pk > 0).sort((a, b) => a.pk - b.pk).map((c) => c.name),
      parents: this.db.all<{ column: string; table: string; target: string }>(
        'select "from" as "column", "table" as "table", "to" as "target" from pragma_foreign_key_list(?)', name)
        .filter((p) => TABLES.includes(p.table)),
    };
  }

  // --- stamping changes ---

  private createTriggers() {
    this.db.run("update sync_state set v = 'on' where k = 'mode'");
    for (const t of this.tables) {
      const changed = t.columns.map((c) => `OLD.${c} is not NEW.${c}`).join(' or ');
      this.createTrigger(t, 'insert', 'NEW', '');
      this.createTrigger(t, 'update', 'NEW', ` and (${changed})`);
      this.createTrigger(t, 'delete', 'OLD', '');
    }
  }

  private createTrigger(t: Table, event: string, row: string, extra: string) {
    this.db.run(`drop trigger if exists sync_trg_${t.name}_${event}`);
    this.db.run(`create trigger sync_trg_${t.name}_${event} after ${event} on ${t.name}
      when (select v from sync_state where k = 'mode') <> 'off'${extra} begin
      insert into sync_stamp (tbl, key, at) values ('${t.name}', json_array(${t.key.map((k) => `${row}.${k}`).join(', ')}),
        case (select v from sync_state where k = 'mode') when 'auto' then '' else strftime('%Y-%m-%dT%H:%M:%fZ', 'now') end)
      on conflict (tbl, key) do update set
        at = case when excluded.at > at then excluded.at else at || '+' end where excluded.at <> '';
      end`);
  }

  /** 'auto': changes made by Waypoint itself, which never win over a real change. 'off': a file is coming in. */
  inMode(mode: 'auto' | 'off', change: () => void) {
    this.db.run("update sync_state set v = ? where k = 'mode'", mode);
    try {
      change();
    } finally {
      this.db.run("update sync_state set v = 'on' where k = 'mode'");
    }
  }

  /** How many rows changed on this phone since a moment ('' = ever). */
  changesSince(moment: string): number {
    return this.db.value<number>('select count(*) from sync_stamp where at > ?', moment)!;
  }

  /** True while the owner has put nothing in yet. */
  isEmpty(): boolean {
    return TABLES.filter((t) => !STARTS_FILLED.includes(t)).every((t) => this.db.value(`select 1 from ${t} limit 1`) === null);
  }

  // --- the file ---

  export(): SyncTables {
    const out: SyncTables = {};
    for (const t of this.tables) {
      const stamps = this.stamps(t);
      const rows = this.rows(t).map((values) => {
        const key = keyText(t, values);
        const at = stamps.get(key) ?? '';
        stamps.delete(key);
        return { at, values };
      });
      // What is left has a time but no row: it was deleted
      const deleted = [...stamps].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, at]) => ({ at, key: JSON.parse(key) as SqlValue[] }));
      out[t.name] = { rows, deleted };
    }
    return out;
  }

  /** Brings the Mac's rows in. Returns how many rows changed here. Call it inside a transaction. */
  bringIn(file: SyncTables): number {
    let changed = 0;
    this.inMode('off', () => {
      for (const t of this.tables) if (file[t.name]) changed += this.bringInRows(t, file[t.name].rows);
      for (const t of [...this.tables].reverse()) if (file[t.name]) changed += this.bringInDeleted(t, file[t.name].deleted);
    });
    return changed;
  }

  private bringInRows(t: Table, rows: SyncTables[string]['rows']): number {
    const stamps = this.stamps(t);
    const here = new Map(this.rows(t).map((r) => [keyText(t, r), r]));
    let changed = 0;
    for (const { at, values } of rows) {
      if (Object.keys(values).length !== t.columns.length || !t.columns.every((c) => c in values)) throw damaged(t);
      const key = keyText(t, values);
      const mine = here.get(key);
      const ours = stamps.get(key) ?? '';
      const known = mine !== undefined || stamps.has(key);
      // On a tie the Mac's row is taken, except for a row deleted here: deleted stays deleted
      if (known && (at < ours || (at === ours && !mine))) continue;
      this.stamp(t, key, at);
      const parentsExist = t.parents.every((p) => values[p.column] === null
        || this.db.value<number>(`select count(*) from ${p.table} where ${p.target} = ?`, values[p.column])! > 0);
      if (!parentsExist || (mine && t.columns.every((c) => mine[c] === values[c]))) continue;
      if (t.name === 'life_area') this.makeRoomForName(values);
      const all = t.columns.map((c) => values[c]);
      if (mine) {
        this.db.run(`update ${t.name} set ${t.columns.map((c) => `${c} = ?`).join(', ')} where ${whereKey(t)}`, ...all, ...t.key.map((k) => values[k]));
      } else {
        this.db.run(`insert into ${t.name} (${t.columns.join(', ')}) values (${all.map(() => '?').join(', ')})`, ...all);
      }
      changed++;
    }
    return changed;
  }

  /** Two life areas can't have the same name: a different one that has it here becomes "Fitness (5)". */
  private makeRoomForName({ id, name }: Row) {
    this.db.run("update life_area set name = name || ' (' || id || ')' where name = ? and id <> ?", name, id);
  }

  private bringInDeleted(t: Table, deleted: SyncTables[string]['deleted']): number {
    const stamps = this.stamps(t);
    let changed = 0;
    for (const { at, key } of deleted) {
      if (key.length !== t.key.length) throw damaged(t);
      const text = JSON.stringify(key);
      if (at < (stamps.get(text) ?? '')) continue; // changed here after it was deleted there, so it stays
      this.stamp(t, text, at);
      changed += this.db.run(`delete from ${t.name} where ${whereKey(t)}`, ...key);
    }
    return changed;
  }

  private rows(t: Table): Row[] {
    return this.db.all(`select * from ${t.name} order by ${t.key.join(', ')}`);
  }

  private stamps(t: Table): Map<string, string> {
    return new Map(this.db.all<{ key: string; at: string }>('select key, at from sync_stamp where tbl = ?', t.name).map((r) => [r.key, r.at]));
  }

  private stamp(t: Table, key: string, at: string) {
    this.db.run('insert into sync_stamp (tbl, key, at) values (?, ?, ?) on conflict (tbl, key) do update set at = excluded.at', t.name, key, at);
  }
}

/** Reads and checks a file chosen on the phone, with a plain-words reason when it can't be used. */
export function readSyncFile(text: string): SyncFile {
  let file: SyncFile | null = null;
  try {
    file = JSON.parse(text) as SyncFile;
  } catch {
    /* not JSON: explained below */
  }
  if (file?.app !== 'waypoint-sync' || !file.tables) throw new RuleError('That is not a Waypoint sync file. Pick "waypoint-from-mac.json".');
  if (file.format !== 1 || file.schema !== SCHEMA) {
    throw new RuleError(file.schema > SCHEMA
      ? 'The file comes from a newer Waypoint. Close this app, open it again with internet, then try once more.'
      : 'The file comes from an older Waypoint. Update Waypoint on that device, then make a new file.');
  }
  return file;
}

const keyText = (t: Table, values: Row) => JSON.stringify(t.key.map((k) => values[k]));
const whereKey = (t: Table) => t.key.map((k) => `${k} = ?`).join(' and ');
const damaged = (t: Table) => new RuleError(`The sync file is damaged (table ${t.name})`);
