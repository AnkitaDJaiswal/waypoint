import { useState } from 'react';
import { formatDate, formatMonthLong, restsOn, routinesApi, weekdayShort, type RoutineMonth, type RoutineRow, type Weekday } from '../../api';
import { toast } from '../../components/Toast';
import { placeAt, useSortable } from '../../hooks/useSortable';
import { isTouch, useTouchGrid } from '../../hooks/useTouchGrid';
import { useUpright } from '../../hooks/useUpright';
import { useDayWindow } from './dayWindow';
import RestDaysMenu from './RestDaysMenu';
import { useColumnWidth } from './useColumnWidth';

type Run = (action: () => Promise<unknown>) => Promise<void>;

/**
 * In plain words: the month's tick grid. One numbered row per routine, one box per day.
 *
 * - Click a box to tick it. Right-click a box to make it a rest day (dark, not counted), or a normal day again.
 * - Drag a row by its name to change the order. Hover a row for ✎ rename, ⬛ weekly rest days, 🗑 remove.
 * - Drag the right edge of "Routine Activities" to make the names column wider.
 * - The grid scrolls with the page; the day header sticks to the top of the window, so 30+ routines stay readable.
 * - On the iPhone: press and hold a box instead of right-clicking, tap a name for ✎ ⬛ 🗑, and drag the number.
 * - An upright iPhone shows seven days at a time, with ‹ › above the grid. Turned sideways it shows the whole month.
 * - The last columns show "done/days that count · %" for the whole month, and the streak.
 */
export default function RoutineGrid({ view, run }: { view: RoutineMonth; run: Run }) {
  const { width, dragging, handle } = useColumnWidth();
  const [renaming, setRenaming] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ routine: RoutineRow; anchor: DOMRect } | null>(null);
  const ids = view.routines.map((r) => r.id);
  const sort = useSortable<'routines'>((id, _list, index) => run(() => routinesApi.reorder(view.month, placeAt(ids, id, index))));
  const nameCell = { width };
  /** The row whose ✎ ⬛ 🗑 were opened by a tap (a mouse just hovers). */
  const [tools, setTools] = useState<number | null>(null);
  const touch = useTouchGrid({
    onHold: (row, day) => flipRest(view.routines[row], day),
    onMove: (row, to) => run(() => routinesApi.reorder(view.month, placeAt(ids, ids[row], to))),
  });

  // An upright iPhone has room for seven days beside the names. Turned sideways, and on the Mac, the whole month is there.
  const upright = useUpright();
  const week = useDayWindow(view.month, view.days, view.today);
  const days = upright ? week.shown : view.days;
  const streakOf = (r: RoutineRow) => r.streak >= 2 && view.month === view.today.slice(0, 7)
    && <span className="streak" title={`${r.streak} days in a row`}>🔥 {r.streak}</span>;

  const tick = (r: RoutineRow, day: string, done: boolean) =>
    run(() => routinesApi.check(r.id, day, done));
  /** Right-click: one day becomes a rest day, or a normal day again. Weekly rest days change in the ⬛ menu. */
  const flipRest = (r: RoutineRow, day: string) => {
    const weekday = new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
    if (r.restWeekdays.includes(weekday.toUpperCase() as Weekday)) {
      toast(`Every ${weekday} is a weekly rest day for "${r.name}". Change it with the routine's ⬛ button.`);
      return;
    }
    run(() => routinesApi.restDay(r.id, day, !restsOn(r, day)));
  };

  return (
    <div className="routine-scroll">
      {upright && (
        <div className="day-window" role="group" aria-label="Days">
          <button type="button" title="Earlier days" aria-label="Earlier days" disabled={!week.back} onClick={week.back}>‹</button>
          <b>{Number(days[0].slice(8))} – {Number(days[days.length - 1].slice(8))} {formatMonthLong(view.month).split(' ')[0]}</b>
          <button type="button" title="Later days" aria-label="Later days" disabled={!week.on} onClick={week.on}>›</button>
        </div>
      )}
      <table className={`routine-grid ${upright ? 'one-week' : ''}`}>
        <thead>
          <tr>
            <th className="name-col" style={nameCell}>
              Routine Activities
              <span className={`col-grip ${dragging ? 'on' : ''}`} {...handle}
                title="Drag to make this column wider or narrower. Double-click to reset." aria-hidden />
            </th>
            {days.map((d) => (
              <th key={d} className={dayClass(view, d)}>
                <span>{weekdayShort(d).slice(0, 1)}</span>
                {Number(d.slice(8))}
              </th>
            ))}
            <th className="done-col">Done</th>
            {!upright && <th className="streak-col">Streak</th>}
          </tr>
        </thead>
        <tbody {...sort.area('routines', view.routines.length)} {...touch.area}>
          {view.routines.map((r, i) => (
            <tr key={r.id} {...(sort.item(r.id, 'routines', i) as React.HTMLAttributes<HTMLTableRowElement>)}
              data-row={i} className={`sortable ${sort.marker('routines', i, view.routines.length)} ${touch.marker(i, view.routines.length)} ${tools === r.id ? 'tools-open' : ''}`}>
              <th className="name-col" style={nameCell}>
                <div className="name-wrap" draggable={!isTouch && renaming !== r.id}>
                  <span className="routine-number" data-drag-handle title="Drag to reorder">{i + 1}.</span>
                  {renaming === r.id ? (
                    <RenameBox name={r.name} onCancel={() => setRenaming(null)}
                      onSave={(name) => run(async () => { await routinesApi.rename(r.id, name); setRenaming(null); })} />
                  ) : (
                    <>
                      <span className="routine-name" onDoubleClick={() => setRenaming(r.id)}
                        onClick={isTouch ? () => setTools(tools === r.id ? null : r.id) : undefined}
                        title={`${r.name} · double-click to edit · drag the number to reorder`}>{r.name}</span>
                      {upright && streakOf(r)}
                      <span className="row-tools">
                        <button type="button" title="Rename" aria-label={`Rename ${r.name}`} onClick={() => setRenaming(r.id)}>✎</button>
                        <button type="button" title="Rest days: weekdays this routine doesn't apply" aria-label={`Rest days for ${r.name}`}
                          className={r.restWeekdays.length > 0 ? 'on' : ''}
                          onClick={(e) => setMenu({ routine: r, anchor: e.currentTarget.getBoundingClientRect() })}>⬛</button>
                        <button type="button" title={`Remove from ${formatMonthLong(view.month)} (past ticks are kept)`} aria-label={`Remove ${r.name}`}
                          onClick={() => run(() => routinesApi.remove(view.month, r.id))}>🗑</button>
                      </span>
                    </>
                  )}
                </div>
              </th>
              {days.map((d) => (
                <td key={d} data-day={d} className={dayClass(view, d)} onContextMenu={(e) => { e.preventDefault(); if (!isTouch) flipRest(r, d); }}>
                  {restsOn(r, d) && !r.checks.includes(d) ? (
                    // A rest day: not counted. Done it anyway? Click to tick it, and then it counts as a done day.
                    <button type="button" className="rest-box" disabled={d > view.today}
                      title={`${weekdayShort(d)} ${formatDate(d)}: rest day, not counted. Click if you did it anyway (it then counts). Right-click to undo the rest day.`}
                      aria-label={`${r.name} on ${d}: rest day, click to tick`} onClick={() => tick(r, d, true)} />
                  ) : (
                    <input type="checkbox" checked={r.checks.includes(d)} disabled={d > view.today}
                      className={restsOn(r, d) ? 'rest-done' : undefined}
                      title={restsOn(r, d)
                        ? `${r.name} · ${weekdayShort(d)} ${formatDate(d)}: rest day, done anyway, so it counts. Untick to make it a plain rest day again.`
                        : `${r.name} · ${weekdayShort(d)} ${formatDate(d)}. Right-click to make it a rest day.`}
                      aria-label={`${r.name} on ${d}`} onChange={(e) => tick(r, d, e.target.checked)} />
                  )}
                </td>
              ))}
              <td className="done-col" title={`${r.done} ticked out of ${r.eligible} days that count this month`}>
                <b>{r.done}/{r.eligible}</b> <span className="muted"><span className="done-dot">· </span>{r.monthRate ?? 0}%</span>
              </td>
              {!upright && <td className="streak-col">{streakOf(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {menu && (
        <RestDaysMenu name={menu.routine.name} chosen={menu.routine.restWeekdays} anchor={menu.anchor} onClose={() => setMenu(null)}
          onSave={(weekdays: Weekday[]) => run(async () => {
            const v = await routinesApi.restWeekdays(view.month, menu.routine.id, weekdays);
            setMenu(null);
            return v;
          })} />
      )}
    </div>
  );
}

/** Today's column is light blue and weekends light grey, on the header and on every box. */
function dayClass(view: RoutineMonth, day: string) {
  const weekend = ['Sat', 'Sun'].includes(weekdayShort(day));
  return `${day === view.today ? 'is-today' : ''} ${weekend ? 'weekend' : ''} ${day > view.today ? 'later' : ''}`;
}

function RenameBox({ name, onSave, onCancel }: { name: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(name);
  return (
    <form className="routine-editor" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSave(text); }}>
      <input value={text} onChange={(e) => setText(e.target.value)} autoFocus aria-label="Routine name"
        onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }} />
      <button type="submit" title="Save the new name">Save</button>
    </form>
  );
}
