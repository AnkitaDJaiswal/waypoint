import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import PageLinks from '../../components/PageLinks';
import { OPEN_QUICK_CAPTURE } from '../../components/QuickCapture';
import UndoRedo from '../../components/UndoRedo';
import { useCloseOutside } from '../../hooks/useCloseOutside';

/** The pages the iPhone has. The others are in the sidebar too, marked "On your Mac", until they are built. */
const ON_THE_PHONE = ['/today', '/routines'];

/**
 * In plain words: the two buttons beside every page's title. ☰ opens the sidebar, with the Mac's pages in the Mac's
 * order and Sync below them. ⋯ holds Undo, Redo and Quick Capture. Both stay in view while the page scrolls.
 */
export default function TopButtons({ unsent }: { unsent: boolean }) {
  const [sidebar, setSidebar] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuBox = useCloseOutside<HTMLDivElement>(menu, () => setMenu(false));
  const { pathname } = useLocation();
  // A page opens at its top, not where the last one was scrolled to
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="phone-top">
      <button type="button" className="top-button" title="Open the sidebar" aria-label="Open the sidebar" aria-expanded={sidebar} onClick={() => setSidebar(true)}>
        ☰{unsent && <span className="unsent-dot" aria-label="Changes not sent yet" />}
      </button>
      <div ref={menuBox}>
        <button type="button" className="top-button" title="Undo, Redo and Quick Capture" aria-label="Undo, Redo and Quick Capture"
          aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
        {menu && (
          <div className="top-menu" onClick={() => setMenu(false)}>
            <UndoRedo />
            <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_QUICK_CAPTURE))}>Quick Capture</button>
          </div>
        )}
      </div>
      {sidebar && <PhoneSidebar unsent={unsent} onClose={() => setSidebar(false)} />}
    </div>
  );
}

/** Slides over the page. Choosing a page, or a tap beside the sidebar, closes it. */
function PhoneSidebar({ unsent, onClose }: { unsent: boolean; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="sidebar-cover" onClick={onClose}>
      <nav className="sidebar" aria-label="Main">
        <div className="brand"><span className="brand-mark" aria-hidden>◆</span> Waypoint</div>
        <PageLinks note={(path) => (ON_THE_PHONE.includes(path) ? undefined : 'On your Mac')} />
        <div className="sidebar-foot">
          <NavLink to="/sync">
            <span className="nav-dot" style={{ background: 'var(--accent)' }} aria-hidden />
            Sync{unsent && <small className="unsent">Not sent yet</small>}
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
