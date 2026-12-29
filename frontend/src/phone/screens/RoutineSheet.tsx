import { useState } from 'react';
import { formatMonthLong, routinesApi, weekdayShort, type RoutineMonth, type RoutineRow, type Weekday } from '../../api';

const WEEK: [Weekday, string][] = [['MONDAY', 'Mon'], ['TUESDAY', 'Tue'], ['WEDNESDAY', 'Wed'], ['THURSDAY', 'Thu'],
  ['FRIDAY', 'Fri'], ['SATURDAY', 'Sat'], ['SUNDAY', 'Sun']];

/**
 * In plain words: the panel that slides up from ⋯ on a routine: rename it, move it, set its rest days, or take it
 * off this month's list. It replaces dragging and right-clicking, which a phone doesn't have.
 */
export default function RoutineSheet({ view, routine, day, rests, run, onClose }: {
  view: RoutineMonth;
  routine: RoutineRow;
  day: string;
  rests: boolean;
  run: (action: () => Promise<unknown>) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(routine.name);
  const [sure, setSure] = useState(false);
  const ids = view.routines.map((r) => r.id);
  const at = ids.indexOf(routine.id);
  const weeklyRest = routine.restWeekdays.some((d) => WEEK.find(([x]) => x === d)![1] === weekdayShort(day));
  const dayName = `${weekdayShort(day)} ${Number(day.slice(8))}`;

  const move = (by: number) => {
    const order = [...ids];
    order.splice(at, 1);
    order.splice(at + by, 0, routine.id);
    run(() => routinesApi.reorder(view.month, order));
  };
  const flip = (d: Weekday) => run(() => routinesApi.restWeekdays(view.month, routine.id,
    routine.restWeekdays.includes(d) ? routine.restWeekdays.filter((x) => x !== d) : [...routine.restWeekdays, d]));

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={`Change ${routine.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>{routine.name}</h2><button type="button" onClick={onClose}>Done</button></div>
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (name.trim()) run(() => routinesApi.rename(routine.id, name)); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Routine name" enterKeyHint="done" />
          <button type="submit" disabled={!name.trim() || name.trim() === routine.name}>Rename</button>
        </form>
        <h3>Weekly Rest Days</h3>
        <div className="rest-weekdays" role="group" aria-label="Weekly rest days">
          {WEEK.map(([d, short]) => (
            <button key={d} type="button" className={routine.restWeekdays.includes(d) ? 'on' : ''} aria-pressed={routine.restWeekdays.includes(d)} onClick={() => flip(d)}>{short}</button>
          ))}
        </div>
        <p className="muted small">Rest days are not counted. If you do it anyway, tick it and it counts.</p>
        {!weeklyRest && (
          <button type="button" className="big" onClick={() => run(() => routinesApi.restDay(routine.id, day, !rests))}>
            {rests ? `Make ${dayName} a Normal Day` : `Rest Only on ${dayName}`}
          </button>
        )}
        <div className="sheet-pair">
          <button type="button" className="big" disabled={at === 0} onClick={() => move(-1)}>↑ Move Up</button>
          <button type="button" className="big" disabled={at === ids.length - 1} onClick={() => move(1)}>↓ Move Down</button>
        </div>
        <button type="button" className="big remove" onClick={() => {
          if (!sure) { setSure(true); return; }
          run(() => routinesApi.remove(view.month, routine.id));
          onClose();
        }}>{sure ? `Tap Again to Remove from ${formatMonthLong(view.month).split(' ')[0]}` : 'Remove from This Month'}</button>
        <p className="muted small">Past ticks are kept.</p>
      </div>
    </div>
  );
}
