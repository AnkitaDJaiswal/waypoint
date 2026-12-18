import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays, api, formatDate, isoWeek, weekDates, weekName, weekdayShort, type Task, type WeekBox, type WeekPlanView, type WeekSection,
} from '../../../api';
import TaskItem, { type TaskAction } from '../../../components/TaskItem';
import { toast } from '../../../components/Toast';
import { deleteTasks, useVisibleTasks } from '../../../hooks/taskActions';
import { placeAt, useSortable } from '../../../hooks/useSortable';
import { useTaskContext } from '../../../hooks/useTaskContext';
import PickFromBacklog from './PickFromBacklog';
import StatusIcon from '../../../components/StatusIcon';
import FoldButton from '../../../components/FoldButton';

const BADGE: Record<WeekBox['when'], string> = { THIS: 'This Week', PAST: 'Past Week', NEXT: 'Next Week', LATER: 'Later Week' };
/** The Days filter. */
type DayFilter = 'all' | 'weekTopFive' | 'dayTopThree';
const DAY_FILTERS: { key: DayFilter; label: string; tip: string }[] = [
  { key: 'all', label: 'All Tasks', tip: 'Every task planned on each day' },
  { key: 'weekTopFive', label: 'Week Top 5', tip: "Only the week's Top 5 priorities, on their days" },
  { key: 'dayTopThree', label: "Day's Top 3", tip: 'The Top 3 you chose on the Today page each day (from the Top 5 or new)' },
];

/**
 * In plain words: the Week Planning tab: one week at a time (‹ › to step).
 *
 *   ‹ › Dec-Week-3 – Tasks  #W51 14 to 20 Dec  This Week                      2 of 7 done ███░░
 *   [ Not Finished in Earlier Weeks: 1. task  → Carry to This Week | Leave in Backlog ... ]   ▴
 *   [ Week Top 5 Priorities  ☰ Pick ▴ ]  [ Other Important Tasks  ☰ Pick ▴ ]   (same size, 5 rows)
 *   [ Days ▴  Mon: task  task / Tue: task / ... / Sun ]   Days: All Tasks | Week Top 5 | Day's Top 3
 *
 * Every card has a ▴ button (top right) that minimizes it to its title line. "Pick From Backlog" in a box opens
 * the month's list as a side panel, showing only tasks that are in no week yet; the ticked ones go into that box.
 * A task can also be dragged from the panel onto a day. Tasks are dragged between the boxes and the days.
 * Everything shown (numbers, counts, what each filter holds) comes from the
 * server's WeekPlanView. See docs/specs/2026-12-month-backlog-and-week-planning.md and
 * docs/specs/2026-12-week-planning-round-2.md.
 */
export default function WeekPlanningTab({ week, onWeek, onChanged }: {
  week: string;
  /** Step to another week; the page follows into the week's month. */
  onWeek: (week: string) => void;
  /** Something changed that the Month Planner's numbers should show too. */
  onChanged: () => void;
}) {
  const [view, setView] = useState<WeekPlanView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DayFilter>('all');
  const [picking, setPicking] = useState<WeekSection | null>(null);
  /** Which cards are minimized to a slim title line. */
  const [folded, setFolded] = useState<Record<string, boolean>>({ carry: true });
  const fold = (key: string) => setFolded((f) => ({ ...f, [key]: !f[key] }));
  const foldButton = (key: string, what: string) => <FoldButton folded={!!folded[key]} onToggle={() => fold(key)} what={what} />;
  const pickButton = (section: WeekSection, full = false) => (
    <button type="button" className={`pick-button small ${picking === section ? 'on' : ''}`} disabled={full}
      onClick={() => setPicking(picking === section ? null : section)}
      title={full ? 'The Top 5 is full' : `Pick backlog tasks (not in any week yet) for ${section === 'TOP_FIVE' ? 'the Week Top 5' : 'Other Important Tasks'}`}>
      ☰ Pick From Backlog
    </button>
  );
  const visible = useVisibleTasks();
  const dropTask = useRef<(id: number, list: string, index: number) => void>(() => undefined);
  const sort = useSortable<string>((id, list, index) => dropTask.current(id, list, index));
  const everyTask = view ? [...view.topFive, ...view.others.map((n) => n.task), ...view.days.flatMap((d) => d.all),
    ...view.pickable.map((n) => n.task), ...view.notFinishedEarlier, ...view.unfinishedTopThree, ...view.pendingFromEarlierWeeks] : [];
  const context = useTaskContext(everyTask);

  const load = useCallback(() => api.weekPlan(week).then(setView).catch((e: Error) => setError(e.message)), [week]);
  useEffect(() => {
    load();
    window.addEventListener('tasks-changed', load);
    return () => window.removeEventListener('tasks-changed', load);
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
    onChanged();
  };

  if (!view) return error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>;

  const { box } = view;
  const top = visible(view.topFive);
  const others = view.others.filter((n) => visible([n.task]).length > 0);
  const [name, code] = [weekName(week).replace(/ \(.*\)$/, ''), weekName(week).match(/\((.*)\)/)?.[1] ?? ''];
  const step = (days: number) => onWeek(isoWeek(addDays(box.start, days)));

  const place = (ids: number[], section: WeekSection) => run(async () => {
    const placed = await api.placeAllInWeek(week, ids, section);
    if (placed.topFiveWasFull) toast('The Top 5 is full, so the rest joined Other Important Tasks.');
  });
  const setStatus = (t: Task, status: Task['status']) => run(() => api.updateTask(t.id, { status }));
  const actions = (t: Task): TaskAction[] => [
    ...(t.plannedDate ? [{ label: 'Remove from Its Day', run: () => run(() => api.moveTask(t.id, { to: 'UNPLAN_DAY' })) }] : []),
    ...(t.plannedWeek ? [{ label: 'Take Out of Its Week', run: () => run(() => api.moveTask(t.id, { to: 'MONTH', month: t.planMonth ?? view.month })) }] : []),
    { label: 'Cancel This Task', danger: true, run: () => setStatus(t, 'DROPPED') },
  ];

  // Drag and drop between the Top 5, Other Tasks, the days and the Pick From Backlog panel
  const find = (id: number) => everyTask.find((t) => t.id === id);
  dropTask.current = async (id, list, index) => {
    const task = find(id);
    if (!task) return;
    if (list === 'top5') {
      const ids = placeAt(top.map((t) => t.id), id, index);
      if (ids.length > 5) {
        toast('The Top 5 is full. Move one to Other Important Tasks first.');
        return;
      }
      await run(() => api.setWeekPriorities(week, ids));
      return;
    }
    if (list === 'other') {
      await place([id], 'OTHER');
      return;
    }
    // A day: the task lands there, in the place it was dropped
    const day = view.days.find((d) => d.date === list);
    if (!day) return;
    const ids = placeAt(day.all.map((t) => t.id), id, index);
    await run(async () => {
      if (task.plannedDate !== list) await api.moveTask(id, { to: 'DAY', date: list });
      await api.setDayOrder(list, ids);
    });
  };

  const row = (t: Task, list: string, index: number, length: number, lead?: { number: number; circle?: boolean }, note?: string) => (
    <div key={`${list}-${t.id}`} {...sort.item(t.id, list, index)} className={`sortable ${sort.marker(list, index, length)}`}>
      <TaskItem task={t} context={context} hideArea statusIcon note={note}
        number={lead?.number} numberStyle={lead?.circle ? 'circle' : 'plain'}
        draggable={t.status !== 'DROPPED'}
        dragProps={{ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag }}
        onToggle={(d) => setStatus(t, d ? 'DONE' : 'OPEN')}
        onStatus={(s) => setStatus(t, s)}
        onRename={(title) => run(() => api.updateTask(t.id, { title }))}
        onDelete={() => deleteTasks([t])}
        actions={actions(t)}
        star={list === 'top5'
          ? { on: true, label: 'Move to Other Important Tasks', toggle: () => place([t.id], 'OTHER') }
          : list === 'other' ? { on: false, label: 'Make it a Top 5 priority', toggle: () => place([t.id], 'TOP_FIVE') } : undefined} />
    </div>
  );
  const leftovers = (key: string, title: string, list: Task[], note: (t: Task) => string, help: string) => list.length > 0 && (
    <div className={`panel accent-red week-leftovers ${folded[key] ? 'is-folded' : ''}`}>
      <h2 className="card-title"><span>{title} <span className="card-count">{list.length}</span></span>
        <span className="spacer" />{foldButton(key, 'this list')}</h2>
      {!folded[key] && <>
        <p className="muted small">{help}</p>
        {list.map((t, i) => row(t, 'leftover', i, list.length, { number: i + 1 }, note(t)))}
      </>}
    </div>
  );
  const carry = visible(view.notFinishedEarlier);
  const decide = (action: 'CARRY' | 'LEAVE', taskId?: number) => run(() => api.decideUnfinished(week, action, taskId));

  return (
    <div className="week-planning">
      <div className="wp-head">
        <div className="week-box-nav" role="group" aria-label="Weeks">
          <button type="button" onClick={() => step(-7)} title="Previous week" aria-label="Previous week">‹</button>
          <button type="button" onClick={() => step(7)} title="Next week" aria-label="Next week">›</button>
        </div>
        <h2 className="wp-name">{name} – Tasks <span className="wp-dates">{code} &nbsp; {weekDates(week)}</span></h2>
        <span className={`badge when-${box.when.toLowerCase()}`}>{BADGE[box.when]}</span>
        <span className="spacer" />
        <span className="card-count">{box.done} of {box.total} done</span>
        <div className="mini-bar wp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={box.total} aria-valuenow={box.done} aria-label={`${box.done} of ${box.total} done`}>
          <i style={{ width: `${box.total ? (100 * box.done) / box.total : 0}%` }} />
        </div>
      </div>

      {error && <div className="card error">{error}</div>}

      {carry.length > 0 && (
        <div className={`panel accent-red wp-carry ${folded.carry ? 'is-folded' : ''}`}>
          <div className="card-title">
            <span>Not Finished in Earlier Weeks <span className="card-count">{carry.length}</span></span>
            <span className="spacer" />
            {!folded.carry && <>
              <button type="button" className="chip-button go" onClick={() => decide('CARRY')} title="Move all of them into this week; Top 5 ones stay Top 5 while there is room">→ Carry All to This Week</button>
              <button type="button" className="chip-button" onClick={() => decide('LEAVE')} title="Take all of them out of their week; they stay on the Backlog Tasks List">Leave All in Backlog</button>
            </>}
            {foldButton('carry', 'this list')}
          </div>
          {!folded.carry && carry.map((t, i) => (
            <div key={t.id} className="carry-row">
              <span className="task-number">{i + 1}.</span>
              <StatusIcon status={t.status} />
              <span className="carry-title">{t.title}</span>
              <span className="muted small carry-from">from {weekName(t.plannedWeek!).replace(/ \(.*\)$/, '')}</span>
              <button type="button" className="chip-button go" onClick={() => decide('CARRY', t.id)} title="Move this task into this week; a Top 5 task stays Top 5 while there is room">→ Carry to This Week</button>
              <button type="button" className="chip-button" onClick={() => decide('LEAVE', t.id)} title="Take it out of its week; it stays on the Backlog Tasks List">Leave in Backlog</button>
            </div>
          ))}
        </div>
      )}

      <div className="wp-boxes">
        <div className={`panel accent-blue wp-box drop-list ${folded.top5 ? 'is-folded' : ''} ${sort.isOver('top5') ? 'over' : ''}`} {...sort.area('top5', top.length)} aria-label="Week Top 5 Priorities">
          <h2 className="card-title"><span>Week Top 5 Priorities <span className="card-count">{top.length} of 5 set</span></span>
            <span className="spacer" />{pickButton('TOP_FIVE', top.length >= 5)}{foldButton('top5', 'Week Top 5 Priorities')}</h2>
          {!folded.top5 && <>{top.map((t, i) => row(t, 'top5', i, top.length, { number: i + 1, circle: true }))}
          {Array.from({ length: Math.max(0, 5 - top.length) }, (_, i) => (
            <div key={`empty-${i}`} className="wp-empty-slot"><span className="rank-circle is-empty">{top.length + i + 1}</span>Empty: pick a task from the backlog</div>
          ))}</>}
        </div>
        <div className={`panel accent-blue wp-box drop-list ${folded.other ? 'is-folded' : ''} ${sort.isOver('other') ? 'over' : ''}`} {...sort.area('other', others.length)} aria-label="Other Important Tasks">
          <h2 className="card-title"><span>Other Important Tasks <span className="card-count">{others.length} {others.length === 1 ? 'task' : 'tasks'}</span><small className="muted">If Time Permits</small></span>
            <span className="spacer" />{pickButton('OTHER')}{foldButton('other', 'Other Important Tasks')}</h2>
          {!folded.other && <>{others.length === 0 && <p className="empty small">No other tasks yet: use “Pick From Backlog”.</p>}
          {others.map((n, i) => row(n.task, 'other', i, others.length, { number: n.number }))}</>}
        </div>
      </div>

      {box.carriedAway.length > 0 && (
        <div className="panel carried-away">
          <b className="small">Not finished in this week</b>
          {box.carriedAway.map((c) => (
            <div key={c.task.id} className="carried-row">
              <span className="carried-title">{c.task.title}</span>
              <span className="muted small">{c.toWeek ? `↪ Carried to ${weekName(c.toWeek).replace(/ \(.*\)$/, '')}` : '↩ Left in the Backlog Tasks List'}</span>
            </div>
          ))}
        </div>
      )}

      <div className={`panel accent-blue wp-days-card ${folded.days ? 'is-folded' : ''}`}>
        <div className="card-title">
          <span>Days <small className="muted">Monday to Sunday</small></span>
          <span className="spacer" />
          {!folded.days && <div className="filter-switch" role="group" aria-label="Show on the days">
            {DAY_FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} title={f.tip}>{f.label}</button>
            ))}
          </div>}
          {foldButton('days', 'the days')}
        </div>
        {!folded.days && <><div className="wp-days rows">
          {view.days.map((d) => {
            const tasks = visible(d[filter]);
            return (
              <div key={d.date} className={`wp-day drop-list ${d.today ? 'is-today' : ''} ${sort.isOver(d.date) ? 'over' : ''}`}
                aria-label={`Plan for ${d.date}`} {...sort.area(d.date, tasks.length)}>
                <Link to={d.today ? '/today' : `/today?date=${d.date}`} className="wp-day-name" title="Open this day on the Today page">
                  <b>{weekdayShort(d.date)}</b> <span>{formatDate(d.date).replace(/ \d{4}$/, '')}</span>
                </Link>
                <div className="wp-day-tasks">
                  {tasks.length === 0 ? <p className="empty small">Nothing planned</p> : tasks.map((t, i) => row(t, d.date, i, tasks.length))}
                </div>
              </div>
            );
          })}
        </div>
        {view.noDay > 0 && (
          <p className="no-day-line small">{view.noDay} {view.noDay === 1 ? 'task' : 'tasks'} of this week {view.noDay === 1 ? 'has' : 'have'} no day yet: drag {view.noDay === 1 ? 'it' : 'them'} onto a day.</p>
        )}</>}
      </div>

      {leftovers('topThree', 'Top 3 Not Finished on Earlier Days', visible(view.unfinishedTopThree),
        (t) => `was top 3 on ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`,
        'These stay where they are until you decide. Drag one onto a day or into the Top 5.')}
      {leftovers('pending', 'Other Tasks Still Pending', visible(view.pendingFromEarlierWeeks),
        (t) => `from ${weekdayShort(t.plannedDate!)} ${formatDate(t.plannedDate)}`,
        'Not finished in the week they were planned for. They stay until you decide: drag one onto a day, or use its menu.')}

      {picking && (
        <PickFromBacklog section={picking} tasks={view.pickable.filter((n) => visible([n.task]).length > 0)}
          onClose={() => setPicking(null)}
          onSend={(ids, section) => place(ids, section)}
          dragProps={(t) => ({ onDragStart: () => sort.startDrag(t.id), onDragEnd: sort.endDrag })} />
      )}
    </div>
  );
}
