import { formatMonthLong, isActive, todayIso, type BacklogView } from '../../../api';
import ProgressRing from '../../../components/ProgressRing';
import DayNote from '../DayNote';
import DayRating from '../DayRating';

/**
 * The top card of the Month Backlog, laid out like Today's: "How was your month?" on the left,
 * and on the right a big teal ring with the month's progress plus three small counts.
 */
export default function MonthStrip({ view, onRate, onNote }: {
  view: BacklogView;
  onRate: (stars: number | null) => void;
  onNote: (text: string) => Promise<unknown>;
}) {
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

  return (
    <div className="panel accent-blue day-strip month-strip">
      {month <= thisMonth ? (
        <DayRating stars={view.rating} isToday={month === thisMonth} onRate={onRate} period="month">
          <DayNote date={month} note={view.note} isToday={month === thisMonth} onSave={onNote} period="month" />
        </DayRating>
      ) : (
        <div className="day-rating">
          <h2 className="day-rating-question">How will this month go?</h2>
          <span className="muted small">You can rate this month once it has started.</span>
        </div>
      )}
      <div className="day-strip-progress month-progress">
        {total === 0 ? (
          <>
            <h2 className="card-title">Month Progress</h2>
            <p className="empty">Nothing planned yet. Progress shows here once you add tasks.</p>
          </>
        ) : (
          <div className="month-progress-row">
            <ProgressRing fraction={done / total} size={110} stroke={10} tone="teal" label={`${done} of ${total} tasks done`}>
              <text x="55" y="58" textAnchor="middle" className="ring-big">{done}/{total}</text>
              <text x="55" y="76" textAnchor="middle" className="ring-small">tasks done</text>
            </ProgressRing>
            <div className="month-progress-text">
              <h2 className="card-title">Month Progress <span className="big-percent" title={`${percent}% of this month's tasks are done`}>{percent}% <small>done</small></span></h2>
              <div className="status-summary">
                <span className="status-count status-open" title="Tasks in this month's backlog that are not in a week yet"><b>{notPlanned}</b>Not Planned Yet</span>
                {month >= thisMonth && (
                  <span className="status-count status-unfinished" title="Top 3 tasks from earlier months that were never finished">
                    <b>{view.unfinishedPriorities.length}</b>Unfinished Priorities
                  </span>
                )}
                <span className="status-count status-done">
                  {month === thisMonth ? <><b>{daysLeft}</b>{daysLeft === 1 ? 'day' : 'days'} left in {monthName}</>
                    : <><b>{daysInMonth}</b>days in {monthName}</>}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
