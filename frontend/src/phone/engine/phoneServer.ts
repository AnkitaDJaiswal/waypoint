import type { SqlJsStatic } from 'sql.js';
import { Database } from './database';
import { phoneToday, type Day, type WeekdayName } from './dates';
import { RuleError } from './errors';
import { migrate, SCHEMA } from './migrations';
import { Routines } from './routines';
import { RoutineStore } from './routineStore';
import { readSyncFile, Sync, type SyncFile } from './sync';

/** Where the phone keeps the database file between visits. */
export interface Shelf {
  load(): Promise<Uint8Array | null>;
  save(bytes: Uint8Array): Promise<void>;
}

type Body = Record<string, unknown>;
type Handler = (params: string[], body: Body) => unknown;

const KEEP_UNDO = 10;

/**
 * In plain words: the small kitchen inside the phone. The screens send it the same orders they send the Mac's
 * server ("PUT /api/routines/item/5/checks/2027-01-02") and get the same answers back, with no internet at all.
 * Every change is written to the phone's storage before the screen hears "done".
 */
export class PhoneServer {
  private db!: Database;
  private sync!: Sync;
  private routines!: Routines;
  /** Earlier versions of the database file, newest last, for Undo. */
  private readonly earlier: Uint8Array[] = [];
  private saved: Uint8Array;
  /** One order at a time, so two quick taps can't mix. */
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(private readonly sql: SqlJsStatic, private readonly shelf: Shelf, saved: Uint8Array | null, private readonly today: () => Day) {
    this.open(saved);
    this.saved = this.db.bytes();
  }

  static async start(sql: SqlJsStatic, shelf: Shelf, today: () => Day = phoneToday): Promise<PhoneServer> {
    const server = new PhoneServer(sql, shelf, await shelf.load(), today);
    await shelf.save(server.saved);
    return server;
  }

  private open(file: Uint8Array | null) {
    this.db = new Database(this.sql, file);
    migrate(this.db);
    this.sync = new Sync(this.db);
    this.routines = new Routines(new RoutineStore(this.db), this.today, (change) => this.sync.inMode('auto', change));
  }

  // --- orders from the screens ---

  private readonly routes: [string, RegExp, Handler][] = [
    ['GET', /^\/api\/routines\/([^/]+)$/, ([m]) => this.routines.month(month(m))],
    ['POST', /^\/api\/routines\/([^/]+)$/, ([m], b) => this.routines.add(month(m), b.name as string)],
    ['PATCH', /^\/api\/routines\/item\/(-?\d+)$/, ([id], b) => this.routines.rename(Number(id), b.name as string)],
    ['DELETE', /^\/api\/routines\/([^/]+)\/(-?\d+)$/, ([m, id]) => this.routines.remove(month(m), Number(id))],
    ['PUT', /^\/api\/routines\/([^/]+)\/order$/, ([m], b) => this.routines.reorder(month(m), b.routineIds as number[])],
    ['PUT', /^\/api\/routines\/([^/]+)\/streak-picks$/, ([m], b) => this.routines.chooseStreaks(month(m), b.routineIds as number[])],
    ['PUT', /^\/api\/routines\/item\/(-?\d+)\/checks\/([\d-]+)$/, ([id, day], b) => this.routines.check(Number(id), day, b.done as boolean)],
    ['PUT', /^\/api\/routines\/([^/]+)\/(-?\d+)\/rest-weekdays$/, ([m, id], b) => this.routines.setRestWeekdays(month(m), Number(id), b.weekdays as WeekdayName[])],
    ['PUT', /^\/api\/routines\/item\/(-?\d+)\/rest-days\/([\d-]+)$/, ([id, day], b) => this.routines.setRestDay(Number(id), day, b.rest as boolean)],
  ];

  handle<T>(method: string, url: string, body?: unknown): Promise<T> {
    const order = this.routes.find(([m, path]) => m === method && path.test(url));
    if (!order) return Promise.reject(new RuleError('This is not on the iPhone yet.', 404));
    const [, path, handler] = order;
    return this.change(method !== 'GET', () => handler(path.exec(url)!.slice(1), (body ?? {}) as Body) as T);
  }

  /** Does the work, then writes the database file when something changed. `undoable` keeps the version before it. */
  private change<T>(undoable: boolean, work: () => T): Promise<T> {
    const next = this.queue.then(async () => {
      const before = this.saved;
      const changes = this.totalChanges();
      const result = this.db.transaction(work);
      if (this.totalChanges() !== changes) {
        await this.keep(this.db.bytes());
        if (undoable) {
          this.earlier.push(before);
          if (this.earlier.length > KEEP_UNDO) this.earlier.shift();
        }
      }
      return result;
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  private totalChanges() {
    return this.db.value<number>('select total_changes()')!;
  }

  private async keep(file: Uint8Array) {
    await this.shelf.save(file);
    this.saved = file;
  }

  // --- undo ---

  get canUndo() {
    return this.earlier.length > 0;
  }

  undo(): Promise<void> {
    const next = this.queue.then(async () => {
      const file = this.earlier.pop();
      if (!file) return;
      await this.keep(file);
      this.db.close();
      this.open(file);
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  // --- syncing ---

  private get(key: string) {
    return this.db.value<string>('select v from sync_state where k = ?', key);
  }

  private put(key: string, value: string) {
    this.db.run('insert into sync_state (k, v) values (?, ?) on conflict (k) do update set v = excluded.v', key, value);
  }

  status(): { sample: boolean; empty: boolean; lastSent: string | null; lastReceived: string | null; unsent: number } {
    return {
      sample: this.get('sample') === 'true',
      empty: this.db.value<number>('select count(*) from routine') === 0,
      lastSent: this.get('last_sent'),
      lastReceived: this.get('last_received'),
      unsent: this.sync.changesSince(this.get('sent_up_to') ?? ''),
    };
  }

  /** The file for the Mac. Call `sent` with it once it was really saved. */
  fileForMac(): SyncFile {
    return {
      app: 'waypoint-sync', format: 1, from: 'iphone', sample: this.status().sample, schema: SCHEMA,
      exportedAt: new Date().toISOString(), tables: this.sync.export(),
    };
  }

  sent(file: SyncFile): Promise<void> {
    const newest = Object.values(file.tables).flatMap((t) => [...t.rows, ...t.deleted]).reduce((a, r) => (r.at > a ? r.at : a), '');
    // What was sent can't be un-sent: undoing past this point would only be overruled by the Mac later
    this.earlier.length = 0;
    return this.change(false, () => {
      this.put('last_sent', file.exportedAt);
      this.put('sent_up_to', newest);
    });
  }

  /** Brings the Mac's file in and returns how many rows changed. Sample data is thrown away first. */
  async getFromMac(text: string): Promise<number> {
    const file = readSyncFile(text);
    if (file.from !== 'mac') throw new RuleError('That file was made by this iPhone. Pick "waypoint-from-mac.json".');
    if (this.status().sample) await this.eraseAll();
    const unsentBefore = this.status().unsent;
    return this.change(true, () => {
      const changed = this.sync.bringIn(file.tables);
      this.put('last_received', file.exportedAt);
      // With nothing of our own waiting, what just came from the Mac doesn't need sending back
      if (unsentBefore === 0) this.put('sent_up_to', this.db.value<string>("select coalesce(max(at), '') from sync_stamp")!);
      return changed;
    });
  }

  /** Starts again with an empty database (for leaving the sample). */
  async eraseAll(): Promise<void> {
    await this.queue;
    this.earlier.length = 0;
    this.db.close();
    this.open(null);
    await this.keep(this.db.bytes());
  }

  /** Fills an empty phone with made-up routines, to try things out. */
  async loadSample(): Promise<void> {
    await this.eraseAll();
    const { fillWithSample } = await import('./sample');
    await this.change(false, () => {
      this.put('sample', 'true');
      fillWithSample(this.routines, this.today());
    });
  }
}

function month(text: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) throw new RuleError('Month must look like 2027-01');
  return text;
}
