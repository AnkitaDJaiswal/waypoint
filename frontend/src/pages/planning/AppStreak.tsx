import { useEffect, useState } from 'react';
import { api, type Streak } from '../../api';

/** "🔥 5 days in a row": days on which you added or changed anything in the app. */
export default function AppStreak() {
  const [streak, setStreak] = useState<Streak | null>(null);
  useEffect(() => {
    const load = () => api.streak().then(setStreak).catch(() => undefined);
    load();
    window.addEventListener('app-activity', load);
    return () => window.removeEventListener('app-activity', load);
  }, []);
  if (!streak || streak.current === 0) return null;
  const title = `${streak.current} day${streak.current > 1 ? 's' : ''} in a row with updates in Waypoint`
    + (streak.activeToday ? '' : ' (update something today to keep it going)')
    + ` · best ${streak.best}`;
  return (
    <span className={`app-streak ${streak.activeToday ? '' : 'pending'}`} title={title}>
      🔥 {streak.current} day{streak.current > 1 ? 's' : ''} in a row
    </span>
  );
}
