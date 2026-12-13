import { useState } from 'react';
import { addDays, api, todayIso, type Task } from '../../api';
import TaskItem, { type TaskAction } from '../../components/TaskItem';
import { deleteTasks, moveToNextDay } from '../../hooks/taskActions';
import type { TaskContext } from '../../hooks/useTaskContext';
import { useSortable } from '../../hooks/useSortable';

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

/**
 * In plain words: the "Day-to-Day Activities" card on the Today page. It holds the small things of daily life,
 * such as laundry or paying a bill, kept apart from real planned tasks. An activity only lives on its day: it
 * can move to another day, but never to a week, the month list or the Top 3, so the Month Planner stays about
 * planned work.
 */
export default function DayActivities({ date, isToday, activities, context, run, reload }: Props) {
  const [title, setTitle] = useState('');
  // Its own drag list, so an activity can only be reordered among the other activities.
  const sort = useSortable<'activity'>((id, _list, index) => {
    const ids = activities.map((a) => a.id);
    const at = ids.indexOf(id) < index ? index - 1 : index;
    const order = ids.filter((x) => x !== id);
    order.splice(at, 0, id);
    run(() => api.setDayOrder(date, order));
  });
  const done = activities.filter((a) => a.status === 'DONE').length;

  const moves = (a: Task): TaskAction[] => [
    { label: 'Move to Next Day', run: () => run(() => api.moveTask(a.id, { to: 'DAY', date: addDays(date, 1) })) },
    { label: 'Make It a Task', run: () => run(() => api.updateTask(a.id, { kind: 'TASK' })) },
    { label: 'Drop This Activity', danger: true, run: () => run(() => api.updateTask(a.id, { status: 'DROPPED' })) },
  ];

  return (
    <div className="panel accent-blue" {...sort.area('activity', activities.length)}>
      <h2 className="card-title">
        Day-to-Day Activities {activities.length > 0 && <span className="card-count">{done} of {activities.length} done</span>}
      </h2>
      {activities.length === 0 && <p className="empty">No day-to-day activities for this day. Add small things like laundry or groceries here.</p>}
      {activities.map((a, i) => (
        <div key={a.id} {...sort.item(a.id, 'activity', i)} className={`sortable ${sort.marker('activity', i, activities.length)}`}>
          <TaskItem
            task={a}
            context={context}
            draggable
            onRename={(v) => run(() => api.updateTask(a.id, { title: v }))}
            onStatus={(status) => run(() => api.updateTask(a.id, { status }))}
            onToggle={(isDone) => run(() => api.updateTask(a.id, { status: isDone ? 'DONE' : 'OPEN' }))}
            onNextDay={() => moveToNextDay(a, todayIso(), reload)}
            onDelete={() => deleteTasks([a])}
            actions={moves(a)}
            onPickDay={(d) => run(() => api.moveTask(a.id, { to: 'DAY', date: d }))}
          />
        </div>
      ))}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          run(async () => {
            await api.createTask({ title, plannedDate: date, kind: 'ACTIVITY' });
            setTitle('');
          });
        }}
      >
        <input placeholder={isToday ? 'Add an activity for today' : 'Add an activity for this day'} value={title} onChange={(e) => setTitle(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <p className="muted small">Activities stay on their day and never show on the Month Planner.</p>
    </div>
  );
}
