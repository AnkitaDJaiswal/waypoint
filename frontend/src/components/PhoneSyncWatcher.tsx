import { useEffect } from 'react';
import { phoneSyncApi } from '../api';
import { toast } from './Toast';

const EVERY = 30_000;

/**
 * In plain words: while Waypoint is open on the Mac, asks the server every half minute to look for a new file from
 * the iPhone (nothing happens while iPhone Sync is off). When something came in, the open page loads again.
 */
export default function PhoneSyncWatcher() {
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        if (!(await phoneSyncApi.status()).on) return;
        const { changes } = await phoneSyncApi.check();
        if (changes > 0) {
          window.dispatchEvent(new Event('history-changed'));
          window.dispatchEvent(new Event('app-activity')); // the Undo button now has a step
          toast(`Brought in ${changes} ${changes === 1 ? 'change' : 'changes'} from your iPhone`);
        }
      } catch {
        /* the server is closed or busy: the next check tries again */
      }
    };
    check();
    const timer = setInterval(check, EVERY);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return null;
}
