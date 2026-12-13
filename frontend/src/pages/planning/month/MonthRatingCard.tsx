import { todayIso, type MonthPlanView } from '../../../api';
import DayNote from '../DayNote';
import DayRating from '../DayRating';

/**
 * In plain words: the "How was your month?" card: 1 to 5 stars and a one-line note, the same as Today's.
 * A month that hasn't started yet can't be rated.
 */
export default function MonthRatingCard({ view, onRate, onNote }: {
  view: MonthPlanView;
  onRate: (stars: number | null) => void;
  onNote: (text: string) => Promise<unknown>;
}) {
  const month = view.month;
  const thisMonth = todayIso().slice(0, 7);
  return (
    <div className="panel accent-blue month-rating">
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
    </div>
  );
}
