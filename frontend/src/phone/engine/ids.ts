import type { Database } from './database';

/**
 * In plain words: gives a new row its number. Rows made on the phone get -1, -2, -3 …, and the Mac's get 1, 2, 3 …,
 * so the two can never give two different things the same number. Deleted numbers (kept in sync_stamp) are not used
 * again.
 */
export function nextId(db: Database, table: 'routine' | 'task' | 'brain_dump_entry'): number {
  return db.value<number>(`select min(0, coalesce((select min(id) from ${table}), 0),
    coalesce((select min(json_extract(key, '$[0]')) from sync_stamp where tbl = ?), 0)) - 1`, table)!;
}
