import type { ReactNode } from 'react';
import { weekDates, weekName, type Task, type WeekBox, type WeekSection } from '../../../api';
import DropZone from '../../../components/DropZone';

const BADGE: Record<WeekBox['when'], string> = { THIS: 'This Week', PAST: 'Past Week', NEXT: 'Next Week', LATER: 'Later Week' };

/**
 * In plain words: the week page beside the notebook list, one week at a time, like "Dec-Week-1 – Tasks" in the
 * owner's notebook. Everything it shows (which tasks are Top 5, the done count, where unfinished tasks went,
 * whether it is this, a past or the next week) comes ready from the server in a {@link WeekBox}.
 *
 * - ☰ hides the box so the list spreads over three pages. ‹ › step through the month's weeks. ⤢ opens the
 *   week big, with its days.
 * - Two drop areas: Top 5 Priorities (blue numbered circles) and Other Important Tasks (If Time Permits).
 *   There is no "add" here on purpose: a task must be written in the Backlog Tasks List first, then dragged in.
 * - On this week, a red box offers last week's unfinished tasks: "Carry to This Week" or "Leave in Backlog".
 *   Nothing is carried by itself.
 * - A past week reads back what happened, and says where each unfinished task went.
 */
export default function WeekBoxCard({ box, tasks, canBack, canForward, onBack, onForward, onThisWeek, onHide, onOpen,
  carry, onCarry, onLeave, onPlace, row }: {
  box: WeekBox;
  /** The month's list, to look tasks up by id. */
  tasks: Map<number, Task>;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  /** Jump back to this week; only offered when another week is shown and this month holds this week. */
  onThisWeek?: () => void;
  onHide: () => void;
  onOpen: () => void;
  /** Earlier weeks' unfinished tasks waiting for a decision (only on this week). */
  carry: Task[];
  onCarry: () => void;
  onLeave: () => void;
  onPlace: (taskId: number, section: WeekSection) => void;
  row: (t: Task, opts: { section: WeekSection; number?: number }) => ReactNode;
}) {
  const name = weekName(box.week).replace(/ \(.*\)$/, '');
  const code = `#W${Number(box.week.slice(6))}`;
  const pick = (ids: number[]) => ids.map((id) => tasks.get(id)).filter((t): t is Task => !!t);
  const top = pick(box.topFive);
  const others = pick(box.others);
  const past = box.when === 'PAST';
  const fraction = box.total ? box.done / box.total : 0;

  return (
    <div className={`panel accent-blue week-box ${box.when === 'THIS' ? 'is-this-week' : ''}`}>
      <div className="week-box-head">
        <button type="button" className="backlog-toggle on" onClick={onHide}
          title="Hide the week box and spread the list over three pages" aria-label="Hide the week box">☰</button>
        <div className="week-box-name">
          <b>{name} – Tasks</b>
          <span className="week-box-dates">{code} &nbsp; {weekDates(box.week)}</span>
        </div>
        <div className="week-box-nav">
          <button type="button" onClick={onOpen} title="Open this week big, with its days" aria-label="Open this week big">⤢</button>
        </div>
      </div>
      <div className="week-box-sub">
        <span className={`badge when-${box.when.toLowerCase()}`}>{BADGE[box.when]}</span>
        {onThisWeek && <button type="button" className="link-button" onClick={onThisWeek} title="Show this week">↩ This Week</button>}
        <span className="spacer" />
        <span className="card-count">{box.done} of {box.total} done</span>
        <div className="week-box-nav" role="group" aria-label="Weeks">
          <button type="button" onClick={onBack} disabled={!canBack} title="Previous week" aria-label="Previous week">‹</button>
          <button type="button" onClick={onForward} disabled={!canForward} title="Next week" aria-label="Next week">›</button>
        </div>
      </div>
      <div className="mini-bar" role="progressbar" aria-valuemin={0} aria-valuemax={box.total} aria-valuenow={box.done}
        aria-label={`${box.done} of ${box.total} done`}><i style={{ width: `${fraction * 100}%` }} /></div>

      {past && <p className="week-note">This week is over. Read back what you did; unfinished tasks show where they went.</p>}

      {box.when === 'THIS' && carry.length > 0 && (
        <div className="carry-box">
          <b>{carry.length} {carry.length === 1 ? 'task' : 'tasks'} not finished in earlier weeks</b>
          <ul>{carry.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
          <div className="carry-buttons">
            <button type="button" className="primary" onClick={onCarry} title="Move them into this week; Top 5 ones stay Top 5 while there is room">→ Carry to This Week</button>
            <button type="button" onClick={onLeave} title="Take them out of their week; they stay on the Backlog Tasks List">Leave in Backlog</button>
          </div>
        </div>
      )}

      <DropZone className="week-zone" label="Top 5 Priorities" onDropTask={(id) => onPlace(id, 'TOP_FIVE')}>
        <h3 className="week-zone-title">Top 5 Priorities <span className="muted">{top.length} of 5</span></h3>
        {top.map((t, i) => row(t, { section: 'TOP_FIVE', number: i + 1 }))}
        {top.length === 0 && <p className="empty small">Drag up to five tasks here from the Backlog Tasks List.</p>}
      </DropZone>

      <DropZone className="week-zone" label="Other Important Tasks (If Time Permits)" onDropTask={(id) => onPlace(id, 'OTHER')}>
        <h3 className="week-zone-title">Other Important Tasks (If Time Permits) <span className="muted">{others.length}</span></h3>
        {others.map((t) => row(t, { section: 'OTHER' }))}
        {others.length === 0 && <p className="empty small">Drag more tasks here if there is time this week.</p>}
      </DropZone>

      {box.carriedAway.length > 0 && (
        <div className="carried-away">
          {box.carriedAway.map((c) => (
            <div key={c.task.id} className="carried-row">
              <span className="carried-title">{c.task.title}</span>
              <span className="muted small">{c.toWeek ? `↪ Carried to ${weekName(c.toWeek).replace(/ \(.*\)$/, '')}` : '↩ Left in the Backlog Tasks List'}</span>
            </div>
          ))}
        </div>
      )}
      <p className="muted small">New tasks are written in the Backlog Tasks List first, then dragged here.</p>
    </div>
  );
}
