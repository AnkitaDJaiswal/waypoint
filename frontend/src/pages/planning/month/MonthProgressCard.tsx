import { formatMonthLong, isActive, todayIso, type MonthPlanView } from '../../../api';
import ProgressRing from '../../../components/ProgressRing';

/**
 * In plain words: the "Month Progress" card. A big teal ring with the % done inside it and
 * "9/27 tasks done" under it, beside three small counts: not planned yet, unfinished priorities, days left.
 */
export default function MonthProgressCard({ view }: { view: MonthPlanView }) {
  const month = view.month;
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const total = view.tasks.length;
  const done = view.tasks.filter((t) => t.status === 'DONE').length;
  const notPlanned = view.tasks.filter((t) => !t.plannedWeek && isActive(t.status)).length;
  const percent = total ? Math.round((done * 100) / total) : 0;
  const monthName = formatMonthLong(month).split(' ')[0];
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysLeft = daysInMonth - Number(today.slice(8)) + 1;

  const days = (
    <span className="status-count status-done">
      {month === thisMonth ? <><b>{daysLeft}</b>{daysLeft === 1 ? 'day' : 'days'} left in {monthName}</>
        : <><b>{daysInMonth}</b>days in {monthName}</>}
    </span>
  );

  return (
    <div className="panel accent-blue month-progress">
      <h2 className="card-title">Month Progress</h2>
      {total === 0 ? (
        <>
          <p className="empty">Nothing planned yet. Progress shows here once you add tasks.</p>
          <div className="status-summary">{days}</div>
        </>
      ) : (
        <div className="month-progress-row">
          <div className="ring-box">
            <ProgressRing fraction={done / total} size={110} stroke={10} tone="teal" label={`${percent}% done: ${done} of ${total} tasks`}>
              <text x="55" y="63" textAnchor="middle" className="ring-percent">{percent}%</text>
            </ProgressRing>
            <span className="ring-caption"><b>{done}/{total}</b> tasks done</span>
          </div>
          <div className="status-summary stacked">
            <span className="status-count status-open" title="Tasks of this month that are not in a week yet"><b>{notPlanned}</b>Not Planned Yet</span>
            {month >= thisMonth && (
              <span className="status-count status-unfinished" title="Top 3 tasks from earlier months that were never finished">
                <b>{view.unfinishedPriorities.length}</b>Unfinished Priorities
              </span>
            )}
            {days}
          </div>
        </div>
      )}
    </div>
  );
}
