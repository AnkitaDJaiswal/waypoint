import { useState } from 'react';
import { formatMonthLong, type Task } from '../../../api';

/**
 * In plain words: the slim red bar above the Backlog Tasks List: "5 tasks still open from earlier months ·
 * Sep 1 · Oct 2 · Nov 2". "Show ▾" opens one column per month. Each task can be brought into this month
 * (it joins the end of the list with the next number), all of them at once with "Bring All", or dragged onto
 * the list. Nothing moves by itself. The tasks come from the server (MonthPlanView.fromEarlierMonths),
 * already in month order; this component only lays them out.
 */
export default function EarlierMonthsBar({ month, tasks, row, onBring, onBringAll }: {
  month: string;
  tasks: Task[];
  /** Draws one task row (so it keeps every usual action: edit, delete, ⋯ menu, drag). */
  row: (t: Task) => React.ReactNode;
  onBring: (t: Task) => void;
  onBringAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (tasks.length === 0) return null;
  const monthName = formatMonthLong(month).split(' ')[0];
  const short = (ym: string) => formatMonthLong(ym).slice(0, 3);
  // Group by month for display only; the order is the server's
  const groups = new Map<string, Task[]>();
  tasks.forEach((t) => groups.set(t.planMonth ?? '', [...(groups.get(t.planMonth ?? '') ?? []), t]));

  return (
    <div className="panel accent-red earlier-bar">
      <div className="earlier-row">
        <b>{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} still open from earlier months</b>
        <span className="muted small">{[...groups].map(([m, list]) => `${short(m)} ${list.length}`).join(' · ')}</span>
        <span className="spacer" />
        <button type="button" className="chip-button" onClick={onBringAll}
          title={`Bring all ${tasks.length} into ${monthName}'s Backlog Tasks List`}>Bring All {tasks.length} Into {monthName}</button>
        <button type="button" className="link-button" aria-expanded={open} onClick={() => setOpen(!open)}
          title={open ? 'Hide these tasks' : 'Show these tasks, month by month'}>{open ? 'Hide ▴' : 'Show ▾'}</button>
      </div>
      {open && (
        <div className={`earlier-cols ${groups.size === 1 ? 'one-month' : ''}`}>
          {[...groups].map(([m, list]) => (
            <div key={m}>
              <div className="earlier-month">{formatMonthLong(m)} <span className="muted">{list.length}</span></div>
              <div className="earlier-list">
              {list.map((t, i) => (
                <div key={t.id} className="earlier-task">
                  <span className="task-number">{i + 1}.</span>
                  {row(t)}
                  <button type="button" className="chip-button go" onClick={() => onBring(t)}
                    title={`Bring into ${monthName}'s Backlog Tasks List`}>→ {monthName}</button>
                </div>
              ))}
              </div>
            </div>
          ))}
          <p className="muted small earlier-help">Or drag a task onto the Backlog Tasks List.</p>
        </div>
      )}
    </div>
  );
}
