import type { SqlJsStatic } from 'sql.js';
import type { HistoryState } from '../../api';
import { ActivityStreak } from './activityStreak';
import { Database } from './database';
import { phoneNow, type Moment } from './dates';
import { RuleError } from './errors';
import { migrate, SCHEMA } from './migrations';
import { labelOf, ordersFor, type Body, type Order } from './orders';
import { readSyncFile, Sync, type SyncFile } from './sync';

/** Where the phone keeps the database file between visits. */
export interface Shelf {
  load(): Promise<Uint8Array | null>;
  save(bytes: Uint8Array): Promise<void>;
}

const KEEP_UNDO = 100; // as on the Mac

/** One change that can be undone or redone: its name, and the database file on the other side of it. */
interface Step {
  label: string;
  file: Uint8Array;
}

/**
 * In plain words: the small kitchen inside the phone. The screens send it the same orders they send the Mac's
 * server ("PUT /api/routines/item/5/checks/2027-01-02") and get the same answers back, with no internet at all.
 * Every change is written to the phone's storage before the screen hears "done".
 */
export class PhoneServer {
  private db!: Database;
  private sync!: Sync;
  private streak!: ActivityStreak;
  private orders!: Order[];
  /** Earlier versions of the database file, newest last, for Undo; and the ones undone, for Redo. */
  private readonly earlier: Step[] = [];
  private readonly later: Step[] = [];
  private saved: Uint8Array;
  /** One order at a time, so two quick taps can't mix. */
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(private readonly sql: SqlJsStatic, private readonly shelf: Shelf, saved: Uint8Array | null, private readonly now: () => Moment) {
    this.open(saved);
    this.saved = this.db.bytes();
  }

  static async start(sql: SqlJsStatic, shelf: Shelf, now: () => Moment = phoneNow): Promise<PhoneServer> {
    const server = new PhoneServer(sql, shelf, await shelf.load(), now);
    await shelf.save(server.saved);
    return server;
  }

  private open(file: Uint8Array | null) {
    this.db = new Database(this.sql, file);
    migrate(this.db);
    this.sync = new Sync(this.db);
    this.streak = new ActivityStreak(this.db, () => this.now().slice(0, 10));
    this.orders = [
      ['GET', /^\/api\/history$/, () => this.history()],
      ['GET', /^\/api\/system\/streak$/, () => this.streak.streak()],
      ...ordersFor(this.db, this.now, (change) => this.sync.inMode('auto', change)),
    ];
  }

  // --- orders from the screens ---

  handle<T>(method: string, url: string, body?: unknown): Promise<T> {
    if (method === 'POST' && url === '/api/history/undo') return this.step(this.earlier, this.later) as Promise<T>;
    if (method === 'POST' && url === '/api/history/redo') return this.step(this.later, this.earlier) as Promise<T>;
    const order = this.orders.find(([m, path]) => m === method && path.test(url));
    if (!order) return Promise.reject(new RuleError('This is not on the iPhone yet.', 404));
    const [, path, handler] = order;
    const work = () => handler(path.exec(url)!.slice(1), (body ?? {}) as Body) as T;
    return method === 'GET' ? this.change(null, work) : this.change(labelOf(method, url), () => this.countingToday(work));
  }

  /** A day on which the owner changed something counts for "days in a row". */
  private countingToday<T>(work: () => T): T {
    const changes = this.totalChanges();
    const result = work();
    if (this.totalChanges() !== changes) this.streak.recordToday();
    return result;
  }

  /** Does the work, then writes the database file when something changed. With a label it can be undone. */
  private change<T>(label: string | null, work: () => T): Promise<T> {
    const next = this.queue.then(async () => {
      const before = this.saved;
      const changes = this.totalChanges();
      const result = this.db.transaction(work);
      if (this.totalChanges() !== changes) {
        await this.keep(this.db.bytes());
        if (label) {
          this.earlier.push({ label, file: before });
          this.later.length = 0;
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

  // --- undo and redo ---

  private history(): HistoryState {
    const undo = this.earlier.at(-1);
    const redo = this.later.at(-1);
    return { canUndo: !!undo, undoLabel: undo?.label ?? null, canRedo: !!redo, redoLabel: redo?.label ?? null };
  }

  /** Goes back to the version on top of one pile, and puts the present one on the other pile. */
  private step(from: Step[], to: Step[]): Promise<HistoryState> {
    const next = this.queue.then(async () => {
      const target = from.pop();
      if (target) {
        to.push({ label: target.label, file: this.saved });
        await this.keep(target.file);
        this.db.close();
        this.open(target.file);
        // Undoing is using the app too, so today stays counted
        const changes = this.totalChanges();
        this.streak.recordToday();
        if (this.totalChanges() !== changes) await this.keep(this.db.bytes());
      }
      return this.history();
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  private forgetSteps() {
    this.earlier.length = 0;
    this.later.length = 0;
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
      empty: this.sync.isEmpty(),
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
    this.forgetSteps();
    return this.change(null, () => {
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
    return this.change('Bring in Mac changes', () => {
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
    this.forgetSteps();
    this.db.close();
    this.open(null);
    await this.keep(this.db.bytes());
  }

  /** Fills an empty phone with made-up days, to try things out. */
  async loadSample(): Promise<void> {
    await this.eraseAll();
    const { fillWithSample } = await import('./sample');
    await this.change(null, () => {
      this.put('sample', 'true');
      fillWithSample(this.db, this.now());
    });
  }
}
