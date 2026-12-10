import { useState, type ReactNode } from 'react';

export const RATING_LABELS = ['', 'Rough day', 'Meh day', 'Normal day', 'Good day', 'Great day'];

/** "How was your day?" with 1 to 5 stars. Click a star to rate; click the same star again to clear. */
export default function DayRating({ stars, isToday, onRate, children }: { stars: number | null; isToday: boolean; onRate: (stars: number | null) => void; children?: ReactNode }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? stars ?? 0;
  return (
    <div className="day-rating" onMouseLeave={() => setHover(null)}>
      <div className="day-rating-row">
      <h2 className="day-rating-question">{isToday ? 'How was your day?' : 'How was this day?'}</h2>
      <div className="stars" role="radiogroup" aria-label="Rate the day">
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
      <span className="day-rating-label muted small">{shown ? RATING_LABELS[shown] : 'Not rated yet'}</span>
      </div>
      {children}
    </div>
  );
}
