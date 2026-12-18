import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, myHealthApi, type GoalCard, type HealthGoalsTab as Tab } from '../../../api';
import ProgressRing from '../../../components/ProgressRing';
import { toast } from '../../../components/Toast';
import { placeAt, useSortable } from '../../../hooks/useSortable';
import { CountUp } from './fx';

const PACE = { AHEAD: 'Ahead', ON_TRACK: 'On Track', BEHIND: 'Behind' } as const;

/**
 * In plain words: the read-only "Health Goals" tab. The same goals as Annual Goals (Health area), in the same order,
 * with four quarter balls each that fill as milestones are reached (a missed one fills only part way). Editing
 * happens on Annual Goals; only the order can change here (drag by the number), and it changes there too.
 */
export default function HealthGoalsTab({ tab, onChanged }: { tab: Tab; onChanged: () => Promise<unknown> }) {
  const [open, setOpen] = useState<number | null>(null);
  const ids = tab.goals.map((g) => g.id);
  const sort = useSortable<'goals'>((id, _l, index) => {
    myHealthApi.orderGoals(tab.year, placeAt(ids, id, index)).then(onChanged).catch((e: Error) => toast(e.message));
  });

  if (tab.goals.length === 0) {
    return (
      <div className="panel mh-empty">
        <p className="muted">No Health goals for {tab.year} yet. Add them on Annual Goals (life area Health), with 4 quarterly milestones each.</p>
        <Link className="button-link" to="/goals">Open Annual Goals</Link>
      </div>
    );
  }

  return (
    <>
      <div className="mh-cards">
        <div className="panel mh-card">
          <ProgressRing fraction={(tab.percent ?? 0) / 100} size={74} stroke={8} tone="teal" label={`Health goals ${tab.percent ?? 0}% done`}>
            <text x="37" y="42" textAnchor="middle" className="ring-text">{tab.percent === null ? '–' : <><CountUp value={tab.percent} />%</>}</text>
          </ProgressRing>
          <div>
            <div className="mh-card-label">{tab.year} Health Goals</div>
            <div className="mh-card-sub">{tab.expectedPercent}% of the year gone</div>
          </div>
        </div>
        <div className="panel mh-card mh-measure">
          <div className="mh-card-label">On Track</div>
          <div className="mh-big"><CountUp value={tab.onTrack} /><small> of {tab.withPace}</small></div>
          <div className="mh-pace-dots">{tab.goals.map((g) => <i key={g.id} className={`pace-${(g.pace ?? 'none').toLowerCase()}`} title={`${g.title}: ${g.pace ? PACE[g.pace] : '–'}`} />)}</div>
        </div>
        <div className="panel mh-card mh-measure">
          <div className="mh-card-label">Milestones Met</div>
          <div className="mh-big"><CountUp value={tab.milestonesMet} /><small> of {tab.milestonesTotal}</small></div>
        </div>
        <div className="panel mh-card mh-measure">
          <div className="mh-card-label">Next Milestone</div>
          {tab.next ? (
            <>
              <div className="mh-next">{tab.next.title}</div>
              <div className="mh-card-sub">{tab.next.goalTitle} · {formatDate(tab.next.targetDate)}</div>
            </>
          ) : <div className="mh-card-sub">All set for the year</div>}
        </div>
      </div>

      <div className="panel accent-teal">
        <div className="panel-head">
          <h2 className="card-title">Goals</h2>
          <span className="muted small">Read only · edit on <Link to="/goals">Annual Goals</Link> · drag the number to reorder</span>
        </div>
        <ol className="mh-goals" {...sort.area('goals', tab.goals.length)}>
          {tab.goals.map((g, i) => (
            <li key={g.id} draggable {...(sort.item(g.id, 'goals', i) as unknown as React.HTMLAttributes<HTMLLIElement>)}
              className={`sortable ${sort.marker('goals', i, tab.goals.length)} ${g.percent === 100 ? 'complete' : ''}`}>
              <div className="mh-goal-row" onClick={() => setOpen(open === g.id ? null : g.id)} aria-expanded={open === g.id}>
                <span className="task-number rank-circle" data-drag-handle title="Drag to change the order">{i + 1}</span>
                <span className="mh-goal-title">{g.title}</span>
                <Quarters g={g} />
                <span className="mh-goal-pct"><CountUp value={g.percent} />%</span>
                {g.pace && <span className={`pace-chip pace-${g.pace.toLowerCase()}`}>{PACE[g.pace]}</span>}
              </div>
              {open === g.id && (
                <div className="mh-goal-more">
                  <ul>
                    {g.milestones.map((m) => (
                      <li key={m.id} className={m.met ? 'met' : ''}>
                        <span className="mh-ball" style={{ ['--fill' as string]: `${Math.round(m.credit * 100)}%` }} aria-hidden />
                        <span>{m.title}</span>
                        <span className="muted small">{[formatDate(m.targetDate), m.targetValue !== null ? `target ${m.targetValue}${g.unit ? ` ${g.unit}` : ''}` : ''].filter(Boolean).join(' · ')}</span>
                        <span className="mh-credit">{m.met ? '✓ Met' : `${Math.round(m.credit * 100)}%`}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="small muted">
                    Now {g.current.toLocaleString()}{g.unit ? ` ${g.unit}` : ''}
                    {g.progressBy === 'MILESTONES' ? ' · each milestone is worth an equal share; a missed one counts the part done' : ''}
                    {' · '}<Link to={`/goals/${g.id}`}>Open on Annual Goals</Link>
                  </p>
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

/** Four (or however many) balls, one per milestone, filled by its credit. */
function Quarters({ g }: { g: GoalCard }) {
  return (
    <span className="mh-balls" aria-label={`${g.milestones.filter((m) => m.met).length} of ${g.milestones.length} milestones met`}>
      {g.milestones.map((m, i) => (
        <span key={m.id} className={`mh-ball ${m.met ? 'met' : ''}`} style={{ ['--fill' as string]: `${Math.round(m.credit * 100)}%`, animationDelay: `${i * 90}ms` }}
          title={`${m.title}: ${m.met ? 'met' : `${Math.round(m.credit * 100)}%`}`} />
      ))}
    </span>
  );
}
