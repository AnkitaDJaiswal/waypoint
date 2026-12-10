import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api';
import { SCREENS } from '../screens';
import UndoRedo from './UndoRedo';

const DOT: Record<string, string> = {
  '/today': 'var(--amber)',
  '/week': 'var(--accent)',
  '/backlog': 'var(--todo)',
  '/routines': 'var(--progress)',
  '/goals': 'var(--violet)',
  '/vision': '#db2777',
  '/braindump': 'var(--teal)',
  '/dashboard': 'var(--done)',
};

export default function Sidebar() {
  const [inbox, setInbox] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const refresh = () => api.brainDumpCount().then((c) => setInbox(c.inbox)).catch(() => undefined);
    refresh();
    window.addEventListener('braindump-changed', refresh);
    return () => window.removeEventListener('braindump-changed', refresh);
  }, [location.pathname]);

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand"><span className="brand-mark" aria-hidden>◆</span> Waypoint</div>
      <UndoRedo />
      <ul>
        {SCREENS.map((s) => (
          <li key={s.path}>
            <NavLink to={s.path}>
              <span className="nav-dot" style={{ background: DOT[s.path] ?? 'var(--line)' }} aria-hidden />
              {s.label}
              {s.path === '/braindump' && inbox > 0 && <span className="count" aria-label={`${inbox} in inbox`}>{inbox}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="sidebar-foot">
        <span className="muted small shortcut">Cmd+K Quick Capture</span>
        <NavLink to="/settings">Settings</NavLink>
      </div>
    </nav>
  );
}
