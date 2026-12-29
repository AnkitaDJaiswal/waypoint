import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { HistoryState, RoutineMonth } from '../../api';
import routineFile from '../../../../shared-tests/routines.json';
import syncFile from '../../../../shared-tests/sync.json';
import { Database } from '../engine/database';
import { RuleError } from '../engine/errors';
import { migrate, SCHEMA } from '../engine/migrations';
import { PhoneServer, type Shelf } from '../engine/phoneServer';
import { Sync, type SyncFile, type SyncTables } from '../engine/sync';

// In plain words: the iPhone's rules play the same files as the Java tests (SharedRoutineCasesTests and
// PhoneSyncTests) and must give the same answers. The rest checks what only the phone does: keep, undo, send.

let sql: Awaited<ReturnType<typeof initSqlJs>>;
beforeAll(async () => { sql = await initSqlJs(); });

class MemoryShelf implements Shelf {
  file: Uint8Array | null = null;
  async load() { return this.file; }
  async save(bytes: Uint8Array) { this.file = bytes; }
}
const TODAY = () => '2027-02-10';
const phone = (shelf: Shelf = new MemoryShelf()) => PhoneServer.start(sql, shelf, TODAY);
const month = (p: PhoneServer, m = '2027-02') => p.handle<RoutineMonth>('GET', `/api/routines/${m}`);
const history = (p: PhoneServer) => p.handle<HistoryState>('GET', '/api/history');
const names = async (p: PhoneServer) => (await month(p)).routines.map((r) => r.name);

type Step = { do: string; body?: unknown; answer: { status: number; body?: unknown } };

describe('routines: the same answers as Java', () => {
  for (const c of routineFile.cases as unknown as { name: string; steps: Step[] }[]) {
    it(c.name, async () => {
      const server = await phone();
      const ids = new Map<string, number>();
      const withIds = (text: string) => [...ids].reduce((t, [name, id]) =>
        t.replaceAll(`"{${name}}"`, String(id)).replaceAll(`{${name}}`, String(id)), text);
      for (const step of c.steps) {
        const [method, url] = withIds(step.do).split(/ (.*)/);
        const body = step.body === undefined ? undefined : JSON.parse(withIds(JSON.stringify(step.body)));
        let answer: unknown;
        try {
          answer = await server.handle(method, url, body);
        } catch (e) {
          if (!(e instanceof RuleError)) throw e;
          expect(e.status, step.do).toBe(step.answer.status);
          if (e.status !== 404) expect({ message: e.message }, step.do).toEqual(step.answer.body);
          continue;
        }
        expect(step.answer.status, step.do).toBeLessThan(300);
        if (answer && typeof answer === 'object') {
          const view = answer as RoutineMonth;
          const byId = new Map(view.routines.map((r) => [r.id, r.name]));
          view.routines.forEach((r) => ids.set(r.name, r.id));
          answer = {
            ...view,
            routines: view.routines.map((r) => ({ ...r, id: r.name })),
            dayCounts: view.dayCounts.map((d) => ({ ...d, restingIds: d.restingIds.map((id) => byId.get(id)) })),
          };
        }
        expect(answer, step.do).toEqual(step.answer.body);
      }
    });
  }
});

describe('sync: the same outcome as Java', () => {
  for (const c of syncFile.cases as unknown as { name: string; here: SyncTables; file: SyncTables; after: SyncTables; changes: number }[]) {
    it(c.name, () => {
      const db = new Database(sql, null);
      migrate(db);
      const sync = new Sync(db);
      db.transaction(() => sync.bringIn(c.here));
      expect(db.transaction(() => sync.bringIn(c.file))).toBe(c.changes);
      const after = Object.fromEntries(Object.entries(sync.export()).filter(([, t]) => t.rows.length + t.deleted.length > 0));
      expect(after).toEqual(c.after);
      expect(db.transaction(() => sync.bringIn(c.file)), 'the same file again').toBe(0);
    });
  }

  it('takes the Mac\'s version on an exact tie, so both end up the same', () => {
    const db = new Database(sql, null);
    migrate(db);
    const sync = new Sync(db);
    db.run("insert into routine (id, name) values (1, 'Here')");
    db.run("update sync_stamp set at = ''");
    const file = sync.export();
    file.routine.rows[0].values.name = 'Mac';
    expect(sync.bringIn(file)).toBe(1);
    expect(db.value('select name from routine')).toBe('Mac');
  });
});

describe('the phone on its own', () => {
  it('keeps every change after closing the app, and gives new routines their own numbers', async () => {
    const shelf = new MemoryShelf();
    let p = await phone(shelf);
    await p.handle('POST', '/api/routines/2027-02', { name: 'Walk' });
    await p.handle('DELETE', `/api/routines/2027-02/${(await month(p)).routines[0].id}`);
    p = await phone(shelf);
    const added = await p.handle<RoutineMonth>('POST', '/api/routines/2027-02', { name: 'Read' });
    expect(added.routines.map((r) => r.id)).toEqual([-2]); // -1 was Walk's, and is never used again
  });

  it('saves nothing when a change is refused', async () => {
    const p = await phone();
    await month(p);
    await expect(p.handle('POST', '/api/routines/2027-02', { name: ' ' })).rejects.toThrow('Name is required');
    expect((await history(p)).canUndo).toBe(false);
    expect(await names(p)).toEqual([]);
  });

  it('undoes and redoes the last changes one by one', async () => {
    const p = await phone();
    for (const name of ['Walk', 'Read']) await p.handle('POST', '/api/routines/2027-02', { name });
    expect(await history(p)).toEqual({ canUndo: true, undoLabel: 'Add routine', canRedo: false, redoLabel: null });
    await p.handle('POST', '/api/history/undo');
    expect(await names(p)).toEqual(['Walk']);
    await p.handle('POST', '/api/history/undo');
    expect(await names(p)).toEqual([]);
    await p.handle('POST', '/api/history/redo');
    expect(await names(p)).toEqual(['Walk']);
    // A new change closes the way forward, as on the Mac
    await p.handle('POST', '/api/routines/2027-02', { name: 'Stretch' });
    expect((await history(p)).canRedo).toBe(false);
    expect(await names(p)).toEqual(['Walk', 'Stretch']);
  });

  it('knows whether something still has to be sent', async () => {
    const p = await phone();
    expect(p.status().unsent).toBe(0);
    await p.handle('POST', '/api/routines/2027-02', { name: 'Walk' });
    expect(p.status().unsent).toBeGreaterThan(0);
    const file = p.fileForMac();
    await p.sent(file);
    expect(p.status().unsent).toBe(0);
    expect((await history(p)).canUndo).toBe(false);
    await expect(p.getFromMac(JSON.stringify(file))).rejects.toThrow('made by this iPhone');
  });

  it('marks sample data, and throws it away when the real data comes from the Mac', async () => {
    const mac = await phone();
    await mac.handle('POST', '/api/routines/2027-02', { name: 'Real' });
    const fromMac: SyncFile = { ...mac.fileForMac(), from: 'mac' };

    const p = await phone();
    await p.loadSample();
    expect(p.fileForMac().sample).toBe(true);
    expect((await month(p)).routines.length).toBe(6);
    await p.getFromMac(JSON.stringify(fromMac));
    expect(p.status().sample).toBe(false);
    expect(p.status().unsent).toBe(0);
    expect(await names(p)).toEqual(['Real']);
  });

  it('explains files it cannot use, and keeps the data', async () => {
    const p = await phone();
    await p.loadSample();
    const file: SyncFile = { ...p.fileForMac(), from: 'mac' };
    await expect(p.getFromMac('hello')).rejects.toThrow('not a Waypoint sync file');
    await expect(p.getFromMac(JSON.stringify({ ...file, schema: SCHEMA + 1 }))).rejects.toThrow('newer Waypoint');
    expect((await month(p)).routines.length).toBe(6);
  });
});
