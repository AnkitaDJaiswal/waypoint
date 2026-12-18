import { useCallback, useEffect, useState } from 'react';
import { formatMonthLong, myHealthApi, type HealthReview } from '../../../api';
import { toast } from '../../../components/Toast';
import { confetti, CountUp, reducedMotion } from './fx';

const SLIDES = 5;
const SECONDS = 7;

/**
 * In plain words: the monthly review as a short story ("Wrapped"): five full-screen slides that move on by
 * themselves. Tap the right half (or →) for the next slide, the left half (or ←) to go back, Esc to close.
 * The last slide asks for a few notes and next month's targets; saving counts one review.
 */
export default function ReviewStory({ month, onClose, onSaved }: { month: string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [review, setReview] = useState<HealthReview | null>(null);
  const [slide, setSlide] = useState(0);
  const [notes, setNotes] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const name = formatMonthLong(month).replace(/ \d{4}$/, '');

  useEffect(() => {
    myHealthApi.review(month).then((r) => {
      setReview(r);
      setNotes(r.notes ?? '');
      setNext(r.nextTargets ?? '');
    }).catch((e: Error) => setError(e.message));
  }, [month]);

  const go = useCallback((by: number) => setSlide((s) => Math.max(0, Math.min(SLIDES - 1, s + by))), []);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [go, onClose]);

  // Moves on by itself, except on the last slide (where she types)
  useEffect(() => {
    if (!review || slide === SLIDES - 1 || reducedMotion()) return;
    const t = setTimeout(() => go(1), SECONDS * 1000);
    return () => clearTimeout(t);
  }, [review, slide, go]);

  useEffect(() => {
    if (slide === 3 && review && (review.milestonesMet.length > 0 || review.bestStreak)) confetti();
  }, [slide, review]);

  const save = async () => {
    try {
      await myHealthApi.saveReview(month, notes, next);
      confetti();
      toast(`✓ ${name} review saved. One more review done for the year!`);
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const tap = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('textarea, button, input')) return;
    const r = e.currentTarget.getBoundingClientRect();
    go(e.clientX < r.left + r.width / 3 ? -1 : 1);
  };

  return (
    <div className="wrapped-overlay" role="dialog" aria-modal="true" aria-label={`${name} health review`}>
      <div className="wrapped" onClick={tap}>
        <div className="wrapped-bars" aria-hidden>
          {Array.from({ length: SLIDES }, (_, i) => (
            <span key={i}><i className={i < slide ? 'full' : i === slide && slide < SLIDES - 1 ? 'run' : i === slide ? 'full' : ''}
              style={{ animationDuration: `${SECONDS}s` }} /></span>
          ))}
        </div>
        <button className="wrapped-close" onClick={onClose} aria-label="Close" title="Close (Esc)">✕</button>
        {error && <p className="wrapped-error">{error}</p>}
        {!review ? <p className="wrapped-loading">Getting your month ready…</p> : (
          <div className="wrapped-slide" key={slide}>
            {slide === 0 && (
              <>
                <p className="wrapped-kicker">Your {name} in habits</p>
                <div className="wrapped-huge"><CountUp value={review.habits.percent} />%</div>
                <p>of your health habits done
                  {review.habits.lastMonthPercent !== null && review.habits.percent !== null &&
                    <> · <b>{review.habits.percent >= review.habits.lastMonthPercent ? '▲' : '▼'} {Math.abs(review.habits.percent - review.habits.lastMonthPercent)}</b> vs last month</>}
                </p>
                {review.habits.best && <p className="wrapped-star">⭐ Star habit: <b>{review.habits.best.name}</b> ({review.habits.best.done} of {review.habits.best.target})</p>}
                <div className="wrapped-bars-list">
                  {review.habits.habits.map((h) => (
                    <div key={h.name}><span>{h.name}</span><i style={{ ['--w' as string]: `${h.percent ?? 0}%` }} /><b>{h.done}/{h.target}</b></div>
                  ))}
                </div>
              </>
            )}
            {slide === 1 && (
              <>
                <p className="wrapped-kicker">Your numbers</p>
                <div className="wrapped-tiles">
                  <Tile label="Weight" value={review.numbers.weight?.change} unit="kg" signed />
                  <Tile label="Waist" value={review.numbers.waist?.change} unit="cm" signed />
                  <Tile label="Avg Steps" value={review.numbers.averages.steps} />
                  <Tile label="Avg Sleep" value={review.numbers.averages.sleepHours} unit="h" decimals={1} />
                  <Tile label="Avg Water" value={review.numbers.averages.water} unit="glasses" />
                  <Tile label="Avg Protein" value={review.numbers.averages.protein} unit="g" />
                </div>
                <p className="wrapped-small">{review.numbers.daysLogged} days logged on Today</p>
              </>
            )}
            {slide === 2 && (
              <>
                <p className="wrapped-kicker">Goals that moved</p>
                {review.goals.length === 0 ? <p>No Health goals yet. Add them on Annual Goals.</p> : (
                  <div className="wrapped-goals">
                    {review.goals.map((g) => (
                      <div key={g.title}>
                        <span>{g.title}</span>
                        <i style={{ ['--w' as string]: `${g.to ?? 0}%` }} />
                        <b>{g.moved > 0 ? `+${g.moved}%` : `${g.to ?? 0}%`}</b>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {slide === 3 && (
              <>
                <p className="wrapped-kicker">Best streak</p>
                {review.bestStreak ? (
                  <>
                    <div className="wrapped-huge">🔥 <CountUp value={review.bestStreak.length} /></div>
                    <p>{review.bestStreak.unit} in a row of <b>{review.bestStreak.habit}</b></p>
                  </>
                ) : <p>A new streak starts with one tick. 🌱</p>}
                {review.milestonesMet.length > 0 && (
                  <div className="wrapped-milestones">
                    <p className="wrapped-kicker">Milestones met 🏆</p>
                    {review.milestonesMet.map((m) => <p key={m.goalTitle + m.title}>✓ {m.title} · <span className="wrapped-small">{m.goalTitle}</span></p>)}
                  </div>
                )}
              </>
            )}
            {slide === 4 && (
              <>
                <p className="wrapped-kicker">Set up next month</p>
                <label className="wrapped-field">What went well, what to change
                  <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Walked every morning; skipped workouts in week 3" />
                </label>
                <label className="wrapped-field">Next month's targets
                  <textarea rows={3} value={next} onChange={(e) => setNext(e.target.value)} placeholder="Walk 2,500 steps a day; strength 3× a week" />
                </label>
                <button className="wrapped-save" onClick={save}>{review.saved ? 'Save Changes' : `Save ${name} Review`}</button>
              </>
            )}
          </div>
        )}
        <p className="wrapped-hint" aria-hidden>tap ‹ left · right › · Esc to close</p>
      </div>
    </div>
  );
}

function Tile({ label, value, unit, signed, decimals = 0 }: { label: string; value: number | null | undefined; unit?: string; signed?: boolean; decimals?: number }) {
  return (
    <div className="wrapped-tile">
      <span>{label}</span>
      <b>{value === null || value === undefined ? '–' : <>{signed && value > 0 ? '+' : ''}<CountUp value={value} decimals={decimals || (Number.isInteger(value) ? 0 : 1)} /></>}</b>
      {unit && value !== null && value !== undefined && <small>{unit}</small>}
    </div>
  );
}
