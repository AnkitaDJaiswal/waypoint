import { formatMonthLong, type MonthPlanView } from '../../../api';
import ProgressRing from '../../../components/ProgressRing';

/**
 * In plain words: the "Month Progress" card. A big teal ring with the % done inside it and
 * "9/27 tasks done" under it, beside three small counts: not planned yet, still open from earlier months,
 * days left. Every number comes ready from the server (MonthPlanView.progress); this card only draws them.
 */
export default function MonthProgressCard({ view }: { view: MonthPlanView }) {
  const { done, total, percent, notPlanned, daysInMonth, daysLeft } = view.progress;
  const monthName = formatMonthLong(view.month).split(' ')[0];

  const days = (
    <span className="status-count status-done">
      {daysLeft !== null ? <><b>{daysLeft}</b>{daysLeft === 1 ? 'day' : 'days'} left in {monthName}</>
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
            {view.fromEarlierMonths.length > 0 && (
              <span className="status-count status-unfinished" title="Tasks from earlier months that are still open">
                <b>{view.fromEarlierMonths.length}</b>From Earlier Months
              </span>
            )}
            {days}
          </div>
        </div>
      )}
    </div>
  );
}
