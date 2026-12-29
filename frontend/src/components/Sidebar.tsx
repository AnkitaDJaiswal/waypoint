import { NavLink } from 'react-router-dom';
import PageLinks from './PageLinks';
import UndoRedo from './UndoRedo';

/** In plain words: the Mac's sidebar: Undo and Redo, every page, and Settings at the bottom. */
export default function Sidebar() {
  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand"><span className="brand-mark" aria-hidden>◆</span> Waypoint</div>
      <UndoRedo />
      <PageLinks />
      <div className="sidebar-foot">
        <span className="muted small shortcut">Cmd+K Quick Capture</span>
        <NavLink to="/settings">Settings</NavLink>
      </div>
    </nav>
  );
}
