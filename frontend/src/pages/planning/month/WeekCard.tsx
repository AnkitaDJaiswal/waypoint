import type { ReactNode } from 'react';
import { weekDates, weekName, type Task, type WeekRef } from '../../../api';
import DropZone from '../../../components/DropZone';

/**
 * In plain words: one week of the month, "Dec-Week-2 (#W50) 7 to 13 Dec", with an arrow to fold or unfold it,
 * a teal bar, "x of y done" on the right, and its tasks (or only its Top 5). Drop a task on it to plan it
 * into this week. The "⤢ Open Week" button (or the week's name) opens the week big, to plan it day by day.
 */
export default function WeekCard({ week, tasks, total, done, isThisWeek, collapsed, onToggle, onOpen, onDropTask, children, count, empty, footer }: {
  week: WeekRef;
  /** The tasks shown; total and done drive the teal bar (every task of the week, or only its Top 5). */
  tasks: Task[];
  total: number;
  done: number;
  /** The words on the right instead of "x of y done", for example "2 of 4 priorities done". */
  count?: string;
  /** What to say when no task is shown. */
  empty?: string;
  /** Shown under the tasks when the week is open, for example the "+ Add Priority" button. */
  footer?: ReactNode;
  isThisWeek: boolean;
  collapsed: boolean;
  onToggle: () => void;
  /** Open this week big (Top 5 and the days Mon to Sun). */
  onOpen: () => void;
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
          title={collapsed ? 'Unfold this week' : 'Fold this week'} aria-label={collapsed ? `Unfold ${weekName(week.week)}` : `Fold ${weekName(week.week)}`}>
          {collapsed ? '▸' : '▾'}
        </button>
        <button type="button" className="week-card-name" onClick={onOpen} title="Open this week big, to plan it day by day">{weekName(week.week)}</button>
        <span className="muted small">{weekDates(week.week)}</span>
        {isThisWeek && <span className="badge">This Week</span>}
        <span className="week-card-count">
          {allDone ? <span className="all-done">✓ All Done 🎉</span> : (count ?? (total > 0 ? `${done} of ${total} done` : '')) && <span className="card-count">{count ?? `${done} of ${total} done`}</span>}
          <button type="button" className="week-open" onClick={onOpen} title="Open this week big: Top 5 and Monday to Sunday"
            aria-label={`Open ${weekName(week.week)} big`}>⤢ Open Week</button>
        </span>
      </div>
      {!collapsed && (
        <>
          {total > 0 && <span className="mini-bar" aria-hidden><i style={{ width: `${percent}%` }} /></span>}
          {tasks.length === 0 && <p className="empty small">{empty ?? 'Drag tasks here from the Backlog Tasks List.'}</p>}
          {children}
          {footer}
        </>
      )}
    </DropZone>
  );
}
