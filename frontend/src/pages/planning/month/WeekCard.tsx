import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { weekDates, weekName, type Task, type WeekRef } from '../../../api';
import DropZone from '../../../components/DropZone';

/**
 * One week of the month: "Dec-Week-2 (#W50) 7 to 13 Dec" with an arrow to hide or show it, a teal bar,
 * "x of y done" on the right, and its tasks. Drop a task on it to plan it into this week.
 */
export default function WeekCard({ week, tasks, total, done, isThisWeek, collapsed, onToggle, onDropTask, children }: {
  week: WeekRef;
  /** The tasks shown (after the status filter); total and done count every task of the week. */
  tasks: Task[];
  total: number;
  done: number;
  isThisWeek: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onDropTask: (id: number) => void;
  children: ReactNode;
}) {
  const percent = total ? (done * 100) / total : 0;
  const allDone = total > 0 && done === total;
  return (
    <DropZone className={`panel accent-blue week-card ${isThisWeek ? 'this-week' : ''} ${collapsed ? 'collapsed' : ''}`}
      label={weekName(week.week)} onDropTask={onDropTask}>
      <div className="week-card-head">
        <button type="button" className="week-arrow" onClick={onToggle} aria-expanded={!collapsed}
          title={collapsed ? 'Show this week' : 'Hide this week'} aria-label={collapsed ? `Show ${weekName(week.week)}` : `Hide ${weekName(week.week)}`}>
          {collapsed ? '▸' : '▾'}
        </button>
        <Link to={`/week?week=${week.week}`} className="week-card-name" title="Open this week">{weekName(week.week)}</Link>
        <span className="muted small">{weekDates(week.week)}</span>
        {isThisWeek && <span className="badge">This Week</span>}
        <span className="week-card-count">
          {allDone ? <span className="all-done">✓ All Done 🎉</span> : total > 0 && <span className="card-count">{done} of {total} done</span>}
        </span>
      </div>
      {!collapsed && (
        <>
          {total > 0 && <span className="mini-bar" aria-hidden><i style={{ width: `${percent}%` }} /></span>}
          {tasks.length === 0 && <p className="empty small">{total ? 'No tasks match.' : 'Drag tasks here'}</p>}
          {children}
        </>
      )}
    </DropZone>
  );
}
