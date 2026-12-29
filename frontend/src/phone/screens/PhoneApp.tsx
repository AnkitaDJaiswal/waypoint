import { useCallback, useEffect, useState } from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import HoverTips from '../../components/HoverTips';
import QuickCapture, { OPEN_QUICK_CAPTURE } from '../../components/QuickCapture';
import Toasts from '../../components/Toast';
import UndoRedo from '../../components/UndoRedo';
import TodayPage from '../../pages/planning/TodayPage';
import RoutinesPage from '../../pages/routines/RoutinesPage';
import type { PhoneServer } from '../engine/phoneServer';
import InstallHelp, { needsInstalling } from './InstallHelp';
import SyncScreen from './SyncScreen';
import Welcome from './Welcome';

/** The bar at the bottom. The pages have the same addresses as on the Mac, so links between them just work. */
const TABS = [
  { path: '/today', name: 'Today', icon: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 15l2 2 4-4' },
  { path: '/routines', name: 'Daily Routines', icon: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5' },
  { path: '/sync', name: 'Sync', icon: 'M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18M12 20v-8M9 14.5l3-3 3 3' },
];

/**
 * In plain words: the frame of the iPhone app: the open page, and the bar at the bottom. More pages join the bar as they
 * are built. The pages themselves are the Mac's own pages, laid out for this screen by phone.css. In Safari itself it
 * only explains how to add Waypoint to the Home Screen, because Safari and the Home Screen app keep separate storage,
 * and data typed in the wrong one would seem lost.
 */
export default function PhoneApp({ server }: { server: PhoneServer }) {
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
  useEffect(() => {
    window.addEventListener('history-changed', replaced);
    return () => window.removeEventListener('history-changed', replaced);
  }, [replaced]);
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
    <MemoryRouter initialEntries={['/today']}>
      <div className="phone">
        <main className="phone-page">
          <TopRow status={status} />
          <Routes key={version}>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<TodayPage />} />
            <Route path="/routines" element={<RoutinesPage />} />
            <Route path="/sync" element={<SyncScreen server={server} status={status} onChanged={refresh} onReplaced={replaced} />} />
            <Route path="*" element={<NotHereYet />} />
          </Routes>
        </main>
        <BottomBar unsent={status.unsent > 0 && !status.sample} />
        <QuickCapture />
        <Toasts />
        <HoverTips />
      </div>
    </MemoryRouter>
  );
}

type Status = ReturnType<PhoneServer['status']>;

/** Above every page but Sync: Undo and Redo, and Quick Capture (Cmd+K on the Mac). */
function TopRow({ status }: { status: Status }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // A page opens at its top, not where the last one was scrolled to
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (pathname === '/sync') return null;
  return (
    <>
      <div className="phone-top">
        <UndoRedo />
        {status.sample && <span className="sample-chip">Sample data</span>}
        <button type="button" className="phone-capture" onClick={() => window.dispatchEvent(new Event(OPEN_QUICK_CAPTURE))}>Quick Capture</button>
      </div>
      {remindToSend(status) && (
        <button type="button" className="send-reminder" onClick={() => navigate('/sync')}>It has been a while since you sent your changes to the Mac. <b>Send now ›</b></button>
      )}
    </>
  );
}

function BottomBar({ unsent }: { unsent: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav className="phone-tabs" aria-label="Main">
      {TABS.map((t) => (
        <button key={t.path} type="button" className={pathname === t.path ? 'on' : ''} aria-current={pathname === t.path ? 'page' : undefined}
          onClick={() => navigate(t.path)}>
          <svg viewBox="0 0 24 24" aria-hidden><path d={t.icon} /></svg>
          {t.name}
          {t.path === '/sync' && unsent && <span className="unsent-dot" aria-label="Changes not sent yet" />}
        </button>
      ))}
    </nav>
  );
}

/** A link on a page can lead to one that is still only on the Mac. */
function NotHereYet() {
  const navigate = useNavigate();
  return (
    <div className="panel accent-blue">
      <h2>Not on the iPhone Yet</h2>
      <p className="muted">This page is still only on your Mac. It comes to the iPhone in a later update.</p>
      <button type="button" className="big" onClick={() => navigate(-1)}>Go Back</button>
    </div>
  );
}

/** Changes waiting, and nothing sent for three days: then a small line offers to send. */
function remindToSend(status: Status): boolean {
  if (status.sample || status.unsent === 0 || !status.lastSent) return false;
  return Date.now() - new Date(status.lastSent).getTime() > 3 * 24 * 60 * 60 * 1000;
}
