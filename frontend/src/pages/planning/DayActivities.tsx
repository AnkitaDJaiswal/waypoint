import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, todayIso, type Task } from '../../api';
import FoldCard from '../../components/FoldCard';
import type { TaskAction } from '../../components/TaskItem';
import { deleteTasks, moveToNextDay } from '../../hooks/taskActions';
import type { TaskContext } from '../../hooks/useTaskContext';
import { useCloseOutside } from '../../hooks/useCloseOutside';
import { useSortable } from '../../hooks/useSortable';
import { isTouch } from '../../hooks/useTouchGrid';

type Props = {
  date: string;
  isToday: boolean;
  /** The day's activities, in the order they were dragged into. */
  activities: Task[];
  context: TaskContext;
  /** Runs a change, shows any error, then reloads the day. */
  run: (action: () => Promise<unknown>) => Promise<void>;
  reload: () => void;
};

/** Where the cursor should go once the list has reloaded: an activity's line, or the empty line. */
type FocusTarget = { id: number; caret?: number } | { blank: true };

/** Pasted lists often carry bullets or numbers ("- milk", "2. bread", "[ ] eggs"): drop them. */
const cleanLine = (s: string) => s.replace(/^\s*(?:[-*•·]|\d+[.)]|\[[ xX]?\])\s*/, '').trim();
const splitLines = (text: string) => text.split(/\r?\n/).map(cleanLine).filter(Boolean);

/**
 * In plain words: the "Day-to-Day Activities" card on the Today page, written like a notebook list. Every line is an
 * activity with its own number and checkbox. Type, press Enter, and the next empty line is ready, so "milk, Enter,
 * bills, Enter, laundry" makes three activities. Backspace on an empty line removes it, ↑ ↓ move between lines, and
 * a pasted list becomes one activity per line.
 *
 * Activities are the small things of daily life, kept apart from planned tasks. An activity only lives on its day:
 * it can move to another day, but never to a week, the month list or the Top 3, so the Month Planner stays about
 * planned work.
 */
export default function DayActivities({ date, isToday, activities, run, reload }: Props) {
  // The one empty line for typing a new activity: its place in the list (null = at the end) and its text.
  const [blankAt, setBlankAt] = useState<number | null>(null);
  const [blankText, setBlankText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<FocusTarget | null>(null);
  // Set while Enter or paste moves the cursor, so the empty line's "on leave" step doesn't run by mistake.
  const moving = useRef(false);
  const [, redraw] = useState(0);
  const at = Math.min(blankAt ?? activities.length, activities.length);

  // Its own drag list (grab a line by its number), so an activity can only be reordered among the activities.
  const sort = useSortable<'activity'>((id, _list, index) => {
    const ids = activities.map((a) => a.id);
    const to = ids.indexOf(id) < index ? index - 1 : index;
    const order = ids.filter((x) => x !== id);
    order.splice(to, 0, id);
    run(() => api.setDayOrder(date, order));
  });

  // After each reload, put the cursor where the last key press asked for.
  useLayoutEffect(() => {
    const target = focusAfter.current;
    if (!target) {
      moving.current = false;
      return;
    }
    if (!list.current) return;
    const el = list.current.querySelector<HTMLInputElement>('blank' in target ? '[data-blank]' : `[data-line="${target.id}"]`);
    if (!el) return;
    focusAfter.current = null;
    el.focus();
    const caret = 'caret' in target && target.caret !== undefined ? target.caret : el.value.length;
    el.setSelectionRange(caret, caret);
    moving.current = false;
  });
  // A different day starts with the empty line at the end again.
  useEffect(() => { setBlankAt(null); setBlankText(''); }, [date]);

  const done = activities.filter((a) => a.status === 'DONE').length;

  /** Creates activities at a place in the list (they are added at the end, then the day's order is set). */
  const createAt = async (titles: string[], index: number) => {
    const made: number[] = [];
    for (const title of titles) made.push((await api.createTask({ title, plannedDate: date, kind: 'ACTIVITY' })).id);
    const order = activities.map((a) => a.id);
    order.splice(index, 0, ...made);
    await api.setDayOrder(date, order);
  };

  /**
   * Runs a change that reloads the list, keeping the cursor where the owner is typing: the lines are redrawn
   * after the reload, so the cursor is put back once more when it is done.
   */
  const keepTyping = (target: FocusTarget, action: () => Promise<unknown>) => {
    moving.current = true;
    focusAfter.current = target;
    run(action).then(() => {
      focusAfter.current = target;
      redraw((n) => n + 1);
    });
  };

  const rename = (a: Task, value: string) => {
    const title = value.trim();
    if (title && title !== a.title) run(() => api.updateTask(a.id, { title }));
  };

  /** Moves the cursor to the line above or below (activities and the empty line all count). */
  const step = (from: HTMLElement, by: number) => {
    const lines = Array.from(list.current?.querySelectorAll<HTMLInputElement>('input.activity-text') ?? []);
    const next = lines[lines.indexOf(from as HTMLInputElement) + by];
    if (next) {
      next.focus();
      next.setSelectionRange(next.value.length, next.value.length);
    }
  };

  const lineKeys = (a: Task, i: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Enter') {
      e.preventDefault();
      // Split the line at the cursor: the start stays, the rest moves to a new empty line underneath.
      const before = el.value.slice(0, el.selectionStart ?? el.value.length);
      const after = el.value.slice(el.selectionEnd ?? el.value.length);
      moving.current = true;
      setBlankAt(i + 1);
      setBlankText(after.trim());
      focusAfter.current = { blank: true };
      if (before.trim() && before.trim() !== a.title) keepTyping({ blank: true }, () => api.updateTask(a.id, { title: before.trim() }));
      else if (!before.trim() && after.trim() && after.trim() !== a.title) {
        // Enter at the very start: the line moves down, an empty line opens above it
        setBlankAt(i);
        setBlankText('');
      }
    } else if (e.key === 'Backspace' && el.value === '') {
      e.preventDefault();
      step(el, -1);
      deleteTasks([a]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(el, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(el, 1);
    } else if (e.key === 'Escape') {
      el.value = a.title;
      el.blur();
    }
  };

  const pasteInto = (a: Task | null, index: number) => (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\n')) return;
    e.preventDefault();
    const el = e.currentTarget;
    const pieces = splitLines(text);
    if (pieces.length === 0) return;
    const before = el.value.slice(0, el.selectionStart ?? 0);
    const after = el.value.slice(el.selectionEnd ?? el.value.length);
    // The first pasted line joins the current line at the cursor; the others become new lines underneath.
    const first = (before + pieces[0]).trim();
    const rest = pieces.slice(1);
    if (after.trim()) rest.push(rest.length ? `${rest.pop()}${after}` : after.trim());
    if (a) {
      setBlankAt(index + 1 + rest.length);
      keepTyping({ blank: true }, async () => {
        if (first && first !== a.title) await api.updateTask(a.id, { title: first });
        if (rest.length) await createAt(rest, index + 1);
      });
    } else {
      setBlankText('');
      setBlankAt(blankAt === null ? null : index + pieces.length);
      keepTyping({ blank: true }, () => createAt(first ? [first, ...rest] : rest, index));
    }
  };

  const blankKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Enter') {
      e.preventDefault();
      const title = blankText.trim();
      if (!title) return;
      setBlankText('');
      setBlankAt(blankAt === null ? null : at + 1);
      keepTyping({ blank: true }, () => createAt([title], at));
    } else if (e.key === 'Backspace' && el.value === '' && activities.length > 0) {
      e.preventDefault();
      step(el, -1);
      setBlankAt(null);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(el, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(el, 1);
    }
  };

  const blankLeave = () => {
    if (moving.current) return;
    const title = blankText.trim();
    const place = at;
    setBlankText('');
    setBlankAt(null);
    if (title) run(() => createAt([title], place));
  };

  const moves = (a: Task): TaskAction[] => [
    { label: 'Move to Next Day', run: () => moveToNextDay(a, todayIso(), reload) },
    { label: 'Make It a Task', run: () => run(() => api.updateTask(a.id, { kind: 'TASK' })) },
    { label: 'Drop This Activity', danger: true, run: () => run(() => api.updateTask(a.id, { status: 'DROPPED' })) },
    { label: 'Delete Activity', danger: true, run: () => deleteTasks([a]) },
  ];

  const blank = (
    <div className="activity-line blank" key="blank">
      <span className="task-number">{at + 1}.</span>
      <input type="checkbox" disabled aria-hidden tabIndex={-1} />
      <input
        className="activity-text"
        data-blank
        value={blankText}
        placeholder={activities.length === 0
          ? `Type ${isToday ? "today's" : "this day's"} first activity, then press Enter for the next one`
          : 'Type the next activity'}
        aria-label="New activity"
        onChange={(e) => setBlankText(e.target.value)}
        onKeyDown={blankKeys}
        onPaste={pasteInto(null, at)}
        onBlur={blankLeave}
      />
    </div>
  );

  // Each activity's line. The empty line sits between them as a sibling, so it keeps its cursor when lines move.
  const lines = activities.map((a, i) => (
    <div key={a.id} {...sort.item(a.id, 'activity', i)} className={`sortable ${sort.marker('activity', i, activities.length)}`}>
      <div className={`activity-line ${a.status === 'DONE' ? 'is-done' : ''}`}>
        <span className="task-number" data-drag-handle draggable={!isTouch} title="Drag to move this line"
          onDragStart={(e) => { e.dataTransfer.setData('text/task-id', String(a.id)); e.dataTransfer.effectAllowed = 'move'; }}>
          {i + 1 + (i >= at ? 1 : 0)}.
        </span>
        <input
          type="checkbox"
          checked={a.status === 'DONE'}
          onChange={(e) => run(() => api.updateTask(a.id, { status: e.target.checked ? 'DONE' : 'OPEN' }))}
          aria-label={`Done: ${a.title}`}
          title={a.status === 'DONE' ? 'Mark as not done' : 'Mark as done'}
        />
        <input
          key={`${a.id}:${a.title}`}
          className="activity-text"
          data-line={a.id}
          defaultValue={a.title}
          aria-label={`Activity ${i + 1}`}
          onKeyDown={lineKeys(a, i)}
          onPaste={pasteInto(a, i)}
          onBlur={(e) => { if (!moving.current && e.currentTarget.value.trim()) rename(a, e.currentTarget.value); }}
        />
        <ActivityMenu actions={moves(a)} onPickDay={(d) => run(() => api.moveTask(a.id, { to: 'DAY', date: d }))} />
      </div>
    </div>
  ));

  return (
    <FoldCard id="activities" title="Day-to-Day Activities" emptyCount="None yet"
      count={activities.length > 0 && `${done} of ${activities.length} done`} {...sort.area('activity', activities.length)}>
      <div className="activity-sheet" ref={list} onClick={(e) => {
        // A click on the sheet's empty space goes to the empty line, like clicking under the last line of a page
        if (e.target === e.currentTarget) list.current?.querySelector<HTMLInputElement>('[data-blank]')?.focus();
      }}>
        {lines.slice(0, at)}
        {blank}
        {lines.slice(at)}
      </div>
      <p className="muted small activity-hint">
        {isTouch
          ? <><kbd>return</kbd> new line · <kbd>⌫</kbd> on an empty line removes it · drag a line by its number</>
          : <><kbd>Enter</kbd> new line · <kbd>Backspace</kbd> on an empty line removes it · <kbd>↑</kbd> <kbd>↓</kbd> move between lines</>}
        {' '}· paste a list to add one activity per line. Activities stay on their day and never show on the Month Planner.
      </p>
    </FoldCard>
  );
}

/** The ⋯ menu at the end of a line: move it to another day, make it a planned task, drop or delete it. */
function ActivityMenu({ actions, onPickDay }: { actions: TaskAction[]; onPickDay: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const menu = useCloseOutside<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div className="menu" ref={menu}>
      <button className="menu-button" aria-haspopup="menu" aria-expanded={open} title="Move or change this activity"
        aria-label="Move or change this activity" onClick={() => setOpen(!open)}>⋯</button>
      {open && (
        <div className="menu-list" role="menu" onMouseLeave={() => setOpen(false)}>
          {actions.map((a) => (
            <button key={a.label} role="menuitem" className={a.danger ? 'danger-link' : ''} onClick={() => { setOpen(false); a.run(); }}>
              {a.label}
            </button>
          ))}
          <label className="menu-date">
            Pick a Day
            <input type="date" min={todayIso()} onChange={(e) => { if (e.target.value) { setOpen(false); onPickDay(e.target.value); } }} />
          </label>
        </div>
      )}
    </div>
  );
}
