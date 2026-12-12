import { useState } from 'react';
import { formatDate, formatMonthLong, weekName, weekdayShort, type Task } from '../../../api';

/** "Top 3 on Fri 28 Nov": the day a task was one of the Top 3. */
export const topThreeOn = (t: Task) => (t.plannedDate ? `Top 3 on ${weekdayShort(t.plannedDate)} ${formatDate(t.plannedDate).replace(/ \d{4}$/, '')}` : 'Top 3');

/** "November", or "Earlier Months" when they come from more than one month. */
export const fromWhen = (tasks: Task[]) => {
  const months = [...new Set(tasks.map((t) => (t.plannedDate ?? '').slice(0, 7)).filter(Boolean))];
  return months.length === 1 ? formatMonthLong(months[0]).split(' ')[0] : 'Earlier Months';
};

/**
 * Top 3 tasks from days in earlier months that were never finished. Folded to one line; Show lists them with
 * a button for each move, and Bring All moves them all into this month's Backlog Tasks List in one step.
 */
export default function UnfinishedPriorities({ month, tasks, targetWeek, onWeek, onBacklog, onDrop, onBringAll }: {
  month: string;
  tasks: Task[];
  /** The week "→ This Week" plans into; null in a month that has no current week. */
  targetWeek: string | null;
  onWeek: (t: Task, week: string) => void;
  onBacklog: (t: Task) => void;
  onDrop: (t: Task) => void;
  onBringAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (tasks.length === 0) return null;
  const monthName = formatMonthLong(month).split(' ')[0];
  const names = tasks.map((t) => t.title).join(', ');

  return (
    <div className="panel accent-red unfinished-card">
      <div className="unfinished-head">
        <span className="unfinished-title">
          <b>{tasks.length} Unfinished {tasks.length === 1 ? 'Priority' : 'Priorities'} from {fromWhen(tasks)}</b>
          {!open && <span className="muted"> · {names}</span>}
        </span>
        <span className="unfinished-buttons">
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide' : 'Show'}</button>
          <button type="button" className="primary" onClick={onBringAll} title={`Move them all to the top of ${monthName}'s Backlog Tasks List`}>
            Bring All into {monthName}
          </button>
        </span>
      </div>
      {open && (
        <div className="unfinished-list">
          {tasks.map((t) => (
            <div key={t.id} className={`task-item status-row-${t.status.toLowerCase().replace('_', '-')}`}>
              <div className="task-text">
                <span className="task-title">{t.title}</span>
                <span className="task-sub">{topThreeOn(t)}</span>
              </div>
              <span className="row-buttons">
                {targetWeek && (
                  <button type="button" className="chip-button" title={`Plan into ${weekName(targetWeek)}`} onClick={() => onWeek(t, targetWeek)}>→ This Week</button>
                )}
                <button type="button" className="chip-button" title={`Move into ${monthName}'s Backlog Tasks List`} onClick={() => onBacklog(t)}>→ Backlog</button>
                <button type="button" className="chip-button drop-button" title="Decided not to do it (kept for the Dashboard)" onClick={() => onDrop(t)}>⊘ Drop</button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
