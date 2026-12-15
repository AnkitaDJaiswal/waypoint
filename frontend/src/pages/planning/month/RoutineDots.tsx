import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { countsOn, formatDate, routinesApi, weekdayShort, type RoutineMonth } from '../../../api';

/**
 * In plain words: "Routines This Month": one circle per day with the day's number on it. Dark green when
 * every routine was done that day, light green when some were, grey when none (or the day hasn't come
 * yet). Today has a blue ring. A small legend explains the shades.
 */
export default function RoutineDots({ month }: { month: string }) {
  const [view, setView] = useState<RoutineMonth | null>(null);
  useEffect(() => {
    routinesApi.month(month).then(setView).catch(() => setView(null));
  }, [month]);

  const days = view?.days ?? [];
  const dot = (day: string) => {
    if (!view || day > view.today) return { cls: 'later', text: 'Not yet' };
    const active = view.routines.filter((r) => countsOn(r, day)); // rest days don't count, unless done anyway
    const done = active.filter((r) => r.checks.includes(day)).length;
    const text = active.length === 0 ? 'No routines' : `${done} of ${active.length} routines done`;
    if (active.length > 0 && done === active.length) return { cls: 'full', text };
    return { cls: done > 0 ? 'some' : 'none', text };
  };

  return (
    <div className="panel accent-blue routine-dots-card">
      <h2 className="card-title">Routines This Month {view?.rate != null && month <= view.today.slice(0, 7) && <span className="card-count">{view.rate}% kept</span>}</h2>
      {view && month > view.today.slice(0, 7) ? (
        <p className="empty">The dots fill in day by day once this month starts.</p>
      ) : !view || view.routines.length === 0 ? (
        <p className="empty">No routines for this month yet.</p>
      ) : (
        <div className="routine-dots">
          {days.map((d) => {
            const { cls, text } = dot(d);
            return (
              <i key={d} className={`${cls} ${d === view.today ? 'today' : ''}`} title={`${weekdayShort(d)} ${formatDate(d)}: ${text}`}>
                {Number(d.slice(8))}
              </i>
            );
          })}
        </div>
      )}
      {view && view.routines.length > 0 && month <= view.today.slice(0, 7) && (
        <div className="dot-legend" aria-hidden>
          <span><i className="full" />All done</span><span><i className="some" />Some done</span><span><i />None</span>
        </div>
      )}
      <p className="muted small"><Link to={`/routines?month=${month}`}>See the Daily Routines Page</Link></p>
    </div>
  );
}
