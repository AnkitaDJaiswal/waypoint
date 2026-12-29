import type { Streak } from '../../api';
import type { Database } from './database';
import { plusDays, type Day } from './dates';

/** In plain words: "🔥 5 days in a row", the twin of ActivityStreak in Java. A day counts when anything was changed that day. */
export class ActivityStreak {
  constructor(private readonly db: Database, private readonly today: () => Day) {}

  recordToday() {
    this.db.run('insert into activity_day (day) values (?) on conflict (day) do nothing', this.today());
  }

  streak(): Streak {
    const today = this.today();
    let best = 0;
    let run = 0;
    let previous: Day | null = null;
    for (const { day } of this.db.all<{ day: string }>('select day from activity_day where day <= ? order by day', today)) {
      run = previous && plusDays(previous, 1) === day ? run + 1 : 1;
      best = Math.max(best, run);
      previous = day;
    }
    const activeToday = previous === today;
    return { current: activeToday || previous === plusDays(today, -1) ? run : 0, best, activeToday };
  }
}
