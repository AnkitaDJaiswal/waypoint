import { Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Placeholder from './pages/Placeholder';
import Settings from './pages/Settings';
import { SCREENS } from './screens';

export default function App() {
  return (
    <div className="shell">
      <Sidebar />
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          {SCREENS.map((s) => (
            <Route key={s.path} path={s.path} element={<Placeholder title={s.label} purpose={s.purpose} phase={s.phase} />} />
          ))}
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
    </div>
  );
}
