import { useState } from 'react';
import { formatLongDate, type HealthPixels, type Pixel } from '../../../api';
import { CountUp } from './fx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * In plain words: the read-only "Year in Pixels". One square per day, one row per month. The more health habits
 * ticked that day, the greener the square. Pick a habit chip to see only that habit; click a square for the day.
 */
export default function PixelsTab({ data }: { data: HealthPixels }) {
  const [only, setOnly] = useState<number | null>(null);
  const [picked, setPicked] = useState<Pixel | null>(null);
  const names = new Map(data.habits.map((h) => [h.id, h.name]));
  const byMonth = MONTHS.map((_, m) => data.days.filter((d) => Number(d.day.slice(5, 7)) === m + 1));
  const level = (d: Pixel) => (only === null ? d.level : d.done.includes(only) ? 4 : 0);
  let index = 0;

  return (
    <>
      <div className="mh-cards">
        <Stat label="Active Days" value={data.activeDays} sub="at least one habit" />
        <Stat label="Perfect Days" value={data.perfectDays} sub="every habit done" />
        <Stat label="Best Run" value={data.bestRun} sub="active days in a row" />
        <Stat label="Current Run" value={data.currentRun} sub={data.currentRun > 0 ? '🔥 keep it going' : 'start today'} />
      </div>

      <div className="panel accent-green">
        <div className="panel-head">
          <h2 className="card-title">{data.year} in Pixels</h2>
          <span className="mh-legend small">less {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`px l${l}`} />)} more</span>
        </div>
        <div className="mh-chips" role="group" aria-label="Show habit">
          <button className={only === null ? 'on' : ''} onClick={() => setOnly(null)}>All Habits</button>
          {data.habits.map((h) => (
            <button key={h.id} className={only === h.id ? 'on' : ''} onClick={() => setOnly(only === h.id ? null : h.id)}>{h.name}</button>
          ))}
        </div>
        {data.habits.length === 0 && <p className="muted">Choose your health habits on This Month, and each day you tick them fills a square.</p>}
        <div className="mh-pixels">
          {byMonth.map((days, m) => (
            <div key={m} className="mh-pixel-row">
              <span className="mh-pixel-month">{MONTHS[m]}</span>
              {days.map((d) => (
                <button key={d.day} className={`px l${level(d)} ${d.future ? 'future' : ''} ${picked?.day === d.day ? 'picked' : ''}`}
                  style={{ animationDelay: `${index++ * 2}ms` }} onClick={() => setPicked(picked?.day === d.day ? null : d)}
                  title={`${d.day}: ${d.count} of ${data.habits.length}`} aria-label={`${d.day}: ${d.count} habits`} />
              ))}
            </div>
          ))}
        </div>
        {picked && (
          <div className="mh-pixel-pop" role="status">
            <b>{formatLongDate(picked.day)}</b>
            {picked.future ? <span className="muted"> · still to come</span> : picked.done.length === 0 ? <span className="muted"> · no habits ticked</span> : (
              <span> · {picked.done.map((id) => names.get(id) ?? 'A habit').join(', ')}</span>
            )}
          </div>
        )}
        <p className="mh-from small">⟵ from Today and Daily Routines · read only</p>
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="panel mh-card mh-measure">
      <div className="mh-card-label">{label}</div>
      <div className="mh-big"><CountUp value={value} /></div>
      <div className="mh-card-sub">{sub}</div>
    </div>
  );
}
