import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import HoverTips from './components/HoverTips';
import Sidebar from './components/Sidebar';
import Settings from './pages/Settings';
import GoalsPage from './pages/goals/GoalsPage';
import GoalDetailPage from './pages/goals/GoalDetailPage';
import TodayPage from './pages/planning/TodayPage';
import MonthPlannerPage from './pages/planning/MonthPlannerPage';
import BrainDumpPage from './pages/braindump/BrainDumpPage';
import RoutinesPage from './pages/routines/RoutinesPage';
import MyHealthPage from './pages/health/my/MyHealthPage';
import DashboardPage from './pages/insights/DashboardPage';
import VisionPage from './pages/vision/VisionPage';
import Toasts from './components/Toast';
import QuickCapture from './components/QuickCapture';
import PhoneSyncWatcher from './components/PhoneSyncWatcher';
import { monthOfWeek } from './api';

/** The month page used to live at /backlog; old bookmarks still land on the Month Planner. */
function OldMonthAddress() {
  const { search } = useLocation();
  return <Navigate to={`/month${search}`} replace />;
}

/**
 * The Week Planner page is gone: weeks are planned on the Month Planner's Week Planning tab.
 * Old /week links land there, on the same week (this week when none is given).
 */
function OldWeekAddress() {
  const { search } = useLocation();
  const week = new URLSearchParams(search).get('week');
  const to = week ? `/month?month=${monthOfWeek(week)}&tab=week&week=${week}` : '/month?tab=week';
  return <Navigate to={to} replace />;
}

export default function App() {
  // After Undo or Redo, reload the page's data by mounting it afresh
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener('history-changed', bump);
    return () => window.removeEventListener('history-changed', bump);
  }, []);
  return (
    <div className="shell">
      <Sidebar />
      <main className="content">
        <Routes key={version}>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/week" element={<OldWeekAddress />} />
          <Route path="/month" element={<MonthPlannerPage />} />
          <Route path="/backlog" element={<OldMonthAddress />} />
          <Route path="/braindump" element={<BrainDumpPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/:id" element={<GoalDetailPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/health" element={<MyHealthPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/vision" element={<VisionPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <PhoneSyncWatcher />
      <QuickCapture />
      <Toasts />
      <HoverTips />
    </div>
  );
}
