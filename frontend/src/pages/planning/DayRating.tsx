import { useState, type ReactNode } from 'react';
import { isTouch } from '../../hooks/useTouchGrid';

const WORDS = ['', 'Rough', 'Meh', 'Normal', 'Good', 'Great'];
/** "Rough day" ... "Great day", or "Rough month" ... "Great month". */
export const ratingLabels = (period: 'day' | 'month') => WORDS.map((w) => (w ? `${w} ${period}` : ''));
export const RATING_LABELS = ratingLabels('day');
/** "Good day", or "Not rated yet". */
export const ratingWord = (stars: number | null, labels = RATING_LABELS) => (stars ? labels[stars] : 'Not rated yet');
export const ratingQuestion = (isToday: boolean, period: 'day' | 'month' = 'day') => (isToday ? `How was your ${period}?` : `How was this ${period}?`);

/**
 * "How was your day?" (or "How was your month?") with 1 to 5 stars.
 * Click a star to rate; click the same star again to clear.
 */
export default function DayRating({ stars, isToday, onRate, children, period = 'day' }: {
  stars: number | null; isToday: boolean; onRate: (stars: number | null) => void; children?: ReactNode; period?: 'day' | 'month';
}) {
  const [hover, setHover] = useState<number | null>(null);
  // A finger doesn't hover: there a star lights up only once it is chosen
  const shown = (isTouch ? null : hover) ?? stars ?? 0;
  const RATING_LABELS = ratingLabels(period);
  return (
    <div className="day-rating" onMouseLeave={() => setHover(null)}>
      <div className="day-rating-row">
      <h2 className="day-rating-question">{ratingQuestion(isToday, period)}</h2>
      <div className="stars" role="radiogroup" aria-label={`Rate the ${period}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}: ${RATING_LABELS[n]}`}
            title={RATING_LABELS[n]}
            className={`star-button ${n <= shown ? 'lit' : ''}`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(null)}
            onClick={() => onRate(stars === n ? null : n)}
          >
            ★
          </button>
        ))}
      </div>
      <span className="day-rating-label muted small">{ratingWord(shown, RATING_LABELS)}</span>
      </div>
      {children}
    </div>
  );
}
