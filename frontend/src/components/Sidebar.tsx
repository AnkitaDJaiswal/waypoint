import { NavLink } from 'react-router-dom';
import { SCREENS } from '../screens';

export default function Sidebar() {
  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand">Waypoint</div>
      <ul>
        {SCREENS.map((s) => (
          <li key={s.path}>
            <NavLink to={s.path}>{s.label}</NavLink>
          </li>
        ))}
      </ul>
      <div className="sidebar-foot">
        <NavLink to="/settings">Settings</NavLink>
      </div>
    </nav>
  );
}
