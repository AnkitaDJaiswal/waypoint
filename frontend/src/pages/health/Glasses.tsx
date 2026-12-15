/**
 * In plain words: a row of water glasses. A full glass is sky blue. Click the next empty glass when you drink
 * one; click a full glass to empty it back to there (for a mis-tap).
 */
export default function Glasses({ count, total, size = 13, onChange }: {
  count: number;
  total: number;
  size?: number;
  onChange: (count: number) => void;
}) {
  const w = size;
  const h = Math.round(size * 1.25);
  const level = Math.round(h * 0.3);
  return (
    <span className="glasses" role="group" aria-label={`Water: ${count} of ${total} glasses`}>
      {Array.from({ length: total }, (_, i) => {
        const full = i < count;
        const next = i === count;
        return (
          <button
            key={i}
            type="button"
            className={`glass ${full ? 'full' : ''} ${next ? 'next' : ''}`}
            aria-label={full ? `Empty glass ${i + 1}` : `Drink glass ${i + 1}`}
            data-tip={full ? 'Click to empty this glass' : 'Click when you drink a glass'}
            onClick={() => onChange(full ? i : i + 1)}
          >
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
              {full && <path d={`M5 ${level} L${w - 5} ${level} L${w - 7} ${h - 3} L7 ${h - 3} Z`} className="water" />}
              <path d={`M3 3 L${w - 3} 3 L${w - 6} ${h - 2} L6 ${h - 2} Z`} className="rim" />
            </svg>
          </button>
        );
      })}
    </span>
  );
}
