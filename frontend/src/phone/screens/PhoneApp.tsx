import { useCallback, useEffect, useState } from 'react';
import Toasts from '../../components/Toast';
import type { PhoneServer } from '../engine/phoneServer';
import InstallHelp, { needsInstalling } from './InstallHelp';
import RoutinesScreen from './RoutinesScreen';
import SyncScreen from './SyncScreen';
import Welcome from './Welcome';

type Tab = 'routines' | 'sync';

/**
 * In plain words: the frame of the iPhone app: the open page, and the bar at the bottom. More pages join the bar
 * as they are built. In Safari itself it only explains how to add Waypoint to the Home Screen, because Safari and
 * the Home Screen app keep separate storage, and data typed in the wrong one would seem lost.
 */
export default function PhoneApp({ server }: { server: PhoneServer }) {
  const [tab, setTab] = useState<Tab>('routines');
  const [status, setStatus] = useState(() => server.status());
  const [welcomed, setWelcomed] = useState(false);
  /** Changes when the data was replaced as a whole (undo, a file from the Mac), so the page loads afresh. */
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => setStatus(server.status()), [server]);
  const replaced = useCallback(() => { refresh(); setVersion((v) => v + 1); }, [refresh]);
  useEffect(() => {
    window.addEventListener('app-activity', refresh);
    return () => window.removeEventListener('app-activity', refresh);
  }, [refresh]);
  // Coming back to the app the next morning must show the new day
  useEffect(() => {
    let day = new Date().toDateString();
    const back = () => {
      if (document.visibilityState !== 'visible' || new Date().toDateString() === day) return;
      day = new Date().toDateString();
      setVersion((v) => v + 1);
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  if (needsInstalling()) return <InstallHelp />;
  if (!welcomed && status.empty && !status.lastReceived && !status.lastSent && status.unsent === 0) {
    return <><Welcome server={server} onReady={() => { setWelcomed(true); replaced(); }} /><Toasts /></>;
  }
  return (
    <div className="phone">
      <main className="phone-page" key={`${tab}-${version}`}>
        {tab === 'routines' && <RoutinesScreen server={server} status={status} onUndo={replaced} onSync={() => setTab('sync')} />}
        {tab === 'sync' && <SyncScreen server={server} status={status} onChanged={refresh} onReplaced={replaced} />}
      </main>
      <nav className="phone-tabs" aria-label="Main">
        <button type="button" className={tab === 'routines' ? 'on' : ''} aria-current={tab === 'routines'} onClick={() => setTab('routines')}>
          <Icon d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5" />Routines
        </button>
        <button type="button" className={tab === 'sync' ? 'on' : ''} aria-current={tab === 'sync'} onClick={() => setTab('sync')}>
          <Icon d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18M12 20v-8M9 14.5l3-3 3 3" />Sync
          {status.unsent > 0 && !status.sample && <span className="unsent-dot" aria-label="Changes not sent yet" />}
        </button>
      </nav>
      <Toasts />
    </div>
  );
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
