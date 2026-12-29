import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api';
import { SCREENS } from '../screens';

const DOT: Record<string, string> = {
  '/today': 'var(--amber)',
  '/month': 'var(--todo)',
  '/routines': 'var(--progress)',
  '/health': 'var(--teal)',
  '/goals': 'var(--violet)',
  '/vision': '#db2777',
  '/braindump': 'var(--teal)',
  '/dashboard': 'var(--done)',
};

/**
 * In plain words: the list of pages in the sidebar, the same on the Mac and the iPhone.
 * {@code note} adds a few small words after a page's name, such as "On your Mac".
 */
export default function PageLinks({ note }: { note?: (path: string) => string | undefined }) {
  const [inbox, setInbox] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const refresh = () => api.brainDumpCount().then((c) => setInbox(c.inbox)).catch(() => undefined);
    refresh();
    window.addEventListener('braindump-changed', refresh);
    return () => window.removeEventListener('braindump-changed', refresh);
  }, [location.pathname]);

  return (
    <ul>
      {SCREENS.map((s) => (
        <li key={s.path}>
          <NavLink to={s.path}>
            <span className="nav-dot" style={{ background: DOT[s.path] ?? 'var(--line)' }} aria-hidden />
            {s.label}
            {s.path === '/braindump' && inbox > 0 && <span className="count" aria-label={`${inbox} in inbox`}>{inbox}</span>}
            {note?.(s.path) && <small className="muted">{note(s.path)}</small>}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
