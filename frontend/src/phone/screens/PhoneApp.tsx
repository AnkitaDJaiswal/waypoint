import { useCallback, useEffect, useState } from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import HoverTips from '../../components/HoverTips';
import QuickCapture from '../../components/QuickCapture';
import Toasts from '../../components/Toast';
import TodayPage from '../../pages/planning/TodayPage';
import RoutinesPage from '../../pages/routines/RoutinesPage';
import { SCREENS } from '../../screens';
import type { PhoneServer } from '../engine/phoneServer';
import InstallHelp, { needsInstalling } from './InstallHelp';
import SyncScreen from './SyncScreen';
import TopButtons from './TopButtons';
import Welcome from './Welcome';

/**
 * In plain words: the frame of the iPhone app: the open page, with ☰ and ⋯ beside its title. The pages
 * are the Mac's own pages, at the same addresses, laid out for this screen by phone.css. In Safari itself it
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
          <TopButtons unsent={status.unsent > 0 && !status.sample} />
          <Routes key={version}>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<TodayPage />} />
            <Route path="/routines" element={<RoutinesPage />} />
            <Route path="/sync" element={<SyncScreen server={server} status={status} onChanged={refresh} onReplaced={replaced} />} />
            <Route path="*" element={<NotHereYet />} />
          </Routes>
          <BottomLine status={status} />
        </main>
        <QuickCapture />
        <Toasts />
        <HoverTips />
      </div>
    </MemoryRouter>
  );
}

type Status = ReturnType<PhoneServer['status']>;

/** One line that stays at the bottom of the screen: that this is sample data, or a reminder to send. */
function BottomLine({ status }: { status: Status }) {
  const navigate = useNavigate();
  if (useLocation().pathname === '/sync') return null;
  if (status.sample) return <p className="bottom-line"><span className="sample-chip">Sample data</span></p>;
  if (!remindToSend(status)) return null;
  return (
    <button type="button" className="bottom-line send-reminder" onClick={() => navigate('/sync')}>It has been a while since you sent your changes to the Mac. <b>Send now ›</b></button>
  );
}

/** A link on a page can lead to one that is still only on the Mac. */
function NotHereYet() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <>
      <header className="phone-head"><h1>{SCREENS.find((s) => pathname.startsWith(s.path))?.label ?? 'Waypoint'}</h1></header>
      <div className="panel accent-blue">
        <h2>Not on the iPhone Yet</h2>
        <p className="muted">This page is still only on your Mac. It comes to the iPhone in a later update.</p>
        <button type="button" className="big" onClick={() => navigate(-1)}>Go Back</button>
      </div>
    </>
  );
}

/** Changes waiting, and nothing sent for three days: then a small line offers to send. */
function remindToSend(status: Status): boolean {
  if (status.sample || status.unsent === 0 || !status.lastSent) return false;
  return Date.now() - new Date(status.lastSent).getTime() > 3 * 24 * 60 * 60 * 1000;
}
