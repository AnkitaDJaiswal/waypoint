import { Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Placeholder from './pages/Placeholder';
import Settings from './pages/Settings';
import GoalsPage from './pages/goals/GoalsPage';
import GoalDetailPage from './pages/goals/GoalDetailPage';
import TodayPage from './pages/planning/TodayPage';
import WeekPage from './pages/planning/WeekPage';
import BacklogPage from './pages/planning/BacklogPage';
import BrainDumpPage from './pages/braindump/BrainDumpPage';
import RoutinesPage from './pages/routines/RoutinesPage';
import DashboardPage from './pages/insights/DashboardPage';
import Toasts from './components/Toast';
import QuickCapture from './components/QuickCapture';
import { SCREENS } from './screens';

export default function App() {
  return (
    <div className="shell">
      <Sidebar />
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/week" element={<WeekPage />} />
          <Route path="/backlog" element={<BacklogPage />} />
          <Route path="/braindump" element={<BrainDumpPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/:id" element={<GoalDetailPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          {SCREENS.filter((s) => s.phase > 3).map((s) => (
            <Route key={s.path} path={s.path} element={<Placeholder title={s.label} purpose={s.purpose} phase={s.phase} />} />
          ))}
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <QuickCapture />
      <Toasts />
    </div>
  );
}
