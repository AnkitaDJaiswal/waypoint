import { useState } from 'react';
import { formatDate, formatMonthLong, type HealthMonthPage, type Measure } from '../../../api';
import ProgressRing from '../../../components/ProgressRing';
import ComingUpCard from './ComingUpCard';
import { CountUp } from './fx';
import HabitsCard from './HabitsCard';
import { StepsChart, WeightChart } from './HealthCharts';
import { CheckinWindow, TestWindow } from './HealthWindows';

/**
 * In plain words: the "This Month" tab. Daily things are picked up from Today and Daily Routines (blue
 * "⟵ from Today" labels); only monthly things are typed here (orange "✏️" labels): the check-in, test results,
 * Coming Up ticks and the review.
 */
export default function ThisMonthTab({ page, onChanged, onPlayReview }: {
  page: HealthMonthPage; onChanged: () => Promise<unknown>; onPlayReview: (month: string) => void;
}) {
  const [dialog, setDialog] = useState<'CHECKIN' | 'TEST' | null>(null);
  const s = page.summary;
  const year = Number(page.month.slice(0, 4));
  const firstOfMonth = `${page.month}-01`;
  const open = (kind: 'CHECKIN' | 'REVIEW' | 'TEST') => (kind === 'REVIEW' ? onPlayReview(page.review?.month ?? page.month) : setDialog(kind));

  return (
    <>
      {page.review && !page.review.saved && (
        <div className="mh-banner">
          <span className="mh-banner-icon" aria-hidden>🎬</span>
          <span><b>Your {formatMonthLong(page.review.month).replace(/ \d{4}$/, '')} health review is ready.</b>
            <span className="small"> Five short slides, then set next month's targets.</span></span>
          <button onClick={() => onPlayReview(page.review!.month)}>▶ Play {formatMonthLong(page.review.month).replace(/ \d{4}$/, '')}, Wrapped</button>
        </div>
      )}

      <div className="mh-cards">
        <div className="panel mh-card">
          <ProgressRing fraction={(s.habitsPercent ?? 0) / 100} size={74} stroke={8} tone="teal" label={`Habits ${s.habitsPercent ?? 0}% done so far`}>
            <text x="37" y="42" textAnchor="middle" className="ring-text">{s.habitsPercent === null ? '–' : <><CountUp value={s.habitsPercent} />%</>}</text>
          </ProgressRing>
          <div>
            <div className="mh-card-label">Habits This Month</div>
            <div className="mh-card-sub">{s.habitsDone} of {s.habitsTarget} so far</div>
            <div className="mh-from small">⟵ from Today</div>
          </div>
        </div>
        <MeasureCard label="Weight" unit="kg" m={s.weight} onAdd={() => setDialog('CHECKIN')} />
        <MeasureCard label="Waist" unit="cm" m={s.waist} onAdd={() => setDialog('CHECKIN')} />
        <div className="panel mh-card mh-measure">
          <div className="mh-card-label">{s.latestTest ? s.latestTest.name : 'Test Results'}</div>
          {s.latestTest ? (
            <>
              <div className="mh-big"><CountUp value={s.latestTest.value} decimals={Number.isInteger(s.latestTest.value) ? 0 : 1} />
                <small> {s.latestTest.unit}</small></div>
              <div className="mh-card-sub">{formatDate(s.latestTest.day)}</div>
            </>
          ) : <div className="mh-card-sub">No results yet</div>}
          <button className="link-button mh-typed small" onClick={() => setDialog('TEST')} title="Add a test result">✏️ Add Result</button>
        </div>
      </div>

      <HabitsCard month={page.month} today={page.today} habits={page.habits} onChanged={onChanged} />

      <div className="mh-grid">
        <ComingUpCard items={page.comingUp} onOpen={open} onChanged={onChanged} />
        <div className="panel accent-blue">
          <div className="panel-head">
            <h2 className="card-title">Weight Plan</h2>
            <span className="mh-legend small"><i className="l-actual" /> actual <i className="l-plan" /> plan</span>
          </div>
          <WeightChart year={year} actual={page.weight.actual} plan={page.weight.plan} />
          <p className="mh-typed muted small">✏️ from the monthly check-in</p>
        </div>
        <div className="panel accent-blue">
          <div className="panel-head">
            <h2 className="card-title">Steps</h2>
            <span className="card-count">avg {page.averages.steps?.toLocaleString() ?? '–'} · target {page.stepsTarget.toLocaleString()}</span>
          </div>
          <StepsChart month={page.month} days={page.steps} target={page.stepsTarget} />
          <p className="mh-from small">⟵ from Today</p>
        </div>
        <div className="panel accent-blue">
          <div className="panel-head">
            <h2 className="card-title">Body Check-Ins</h2>
            <button className="link-button" onClick={() => setDialog('CHECKIN')} title="Add this month's check-in">✏️ Check In</button>
          </div>
          {page.checkins.length === 0 ? (
            <p className="muted">No check-ins yet this year. Weigh and measure on the 1st of each month.</p>
          ) : (
            <table className="mh-table">
              <thead><tr><th>Day</th><th>Weight</th><th>Waist</th><th>Hips</th><th>Arms</th><th>Thighs</th></tr></thead>
              <tbody>
                {page.checkins.map((c) => (
                  <tr key={c.day}>
                    <td>{formatDate(c.day).replace(/ \d{4}$/, '')}</td>
                    <td>{c.weightKg ?? '–'}</td><td>{c.waistCm ?? '–'}</td><td>{c.hipsCm ?? '–'}</td>
                    <td>{c.armsCm ?? '–'}</td><td>{c.thighsCm ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="panel accent-blue">
        <div className="panel-head">
          <h2 className="card-title">Daily Numbers</h2>
          <span className="mh-from small">⟵ from Today's Health</span>
        </div>
        {page.daily.length === 0 ? (
          <p className="muted">Nothing logged this month yet. Water, sleep, calories, protein and steps typed on Today show here.</p>
        ) : (
          <div className="mh-daily">
            <table className="mh-table">
              <thead>
                <tr><th>Day</th><th>💧 Water</th><th>🌙 Sleep</th><th>🥗 Calories</th><th>🧀 Protein</th><th>👣 Steps</th></tr>
              </thead>
              <tbody>
                {page.daily.slice().reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{formatDate(d.day).replace(/ \d{4}$/, '')}</td>
                    <td className={d.water !== null && d.water >= page.targets.waterGlasses ? 'met' : ''}>{d.water || '–'}</td>
                    <td>{d.sleepHours !== null ? `${d.sleepHours} h` : '–'}</td>
                    <td className={d.calories !== null && d.calories <= page.targets.caloriesMax ? 'met' : ''}>{d.calories?.toLocaleString() ?? '–'}</td>
                    <td className={d.protein !== null && d.protein >= page.targets.proteinMin ? 'met' : ''}>{d.protein ? `${d.protein} g` : '–'}</td>
                    <td className={d.steps !== null && d.steps >= page.targets.stepsMin ? 'met' : ''}>{d.steps?.toLocaleString() ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Average</td><td>{page.averages.water ?? '–'}</td>
                  <td>{page.averages.sleepHours !== null ? `${page.averages.sleepHours} h` : '–'}</td>
                  <td>{page.averages.calories?.toLocaleString() ?? '–'}</td>
                  <td>{page.averages.protein ? `${page.averages.protein} g` : '–'}</td>
                  <td>{page.averages.steps?.toLocaleString() ?? '–'}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {dialog === 'CHECKIN' && (
        <CheckinWindow day={page.today.startsWith(page.month) ? page.today : firstOfMonth} last={page.checkins[0] ?? null}
          onClose={() => setDialog(null)} onSaved={onChanged} />
      )}
      {dialog === 'TEST' && <TestWindow onClose={() => setDialog(null)} onSaved={onChanged} />}
    </>
  );
}

/** Weight or waist: the latest check-in, and the change since the one before (down is green). */
function MeasureCard({ label, unit, m, onAdd }: { label: string; unit: string; m: Measure | null; onAdd: () => void }) {
  return (
    <div className="panel mh-card mh-measure">
      <div className="mh-card-label">{label}</div>
      {m ? (
        <>
          <div className="mh-big"><CountUp value={m.value} decimals={Number.isInteger(m.value) ? 0 : 1} /><small> {unit}</small></div>
          <div className={`mh-change ${m.change !== null && m.change < 0 ? 'down' : m.change ? 'up' : ''}`}>
            {m.change === null ? `on ${formatDate(m.day)}` : `${m.change < 0 ? '▼' : '▲'} ${Math.abs(m.change)} ${unit} since last check-in`}
          </div>
        </>
      ) : <div className="mh-card-sub">No check-in yet</div>}
      <button className="link-button mh-typed small" onClick={onAdd} title="Open the monthly check-in">✏️ 1st of month</button>
    </div>
  );
}
