import type { Database } from './database';

/**
 * In plain words: sets up the phone's database with the very same files the Mac uses (Flyway's `V1__….sql`,
 * `V2__….sql`, …), so both always have the same tables. Each file runs once, in order.
 */
const FILES = import.meta.glob<string>('../../../../src/main/resources/db/migration/V*.sql', {
  query: '?raw', import: 'default', eager: true,
});

const MIGRATIONS = Object.entries(FILES)
  .map(([path, sql]) => ({ version: Number(/\/V(\d+)__/.exec(path)![1]), sql }))
  .sort((a, b) => a.version - b.version);

/** The database version this app was built with. A sync file must have the same one. */
export const SCHEMA = MIGRATIONS[MIGRATIONS.length - 1].version;

export function migrate(db: Database) {
  db.run('create table if not exists phone_meta (k text not null primary key, v text)');
  const current = Number(db.value<string>("select v from phone_meta where k = 'schema'") ?? 0);
  for (const m of MIGRATIONS.filter((x) => x.version > current)) {
    db.transaction(() => {
      db.script(m.sql);
      db.run("insert into phone_meta (k, v) values ('schema', ?) on conflict (k) do update set v = excluded.v", String(m.version));
    });
  }
}
