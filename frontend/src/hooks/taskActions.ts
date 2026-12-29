import { useEffect, useState } from 'react';
import { api, addDays, type Task } from '../api';
import { toast } from '../components/Toast';
import { isTouch } from './useTouchGrid';

// Tasks waiting to be deleted. They disappear at once and are deleted after a few seconds unless undone.
const hidden = new Set<number>();
const timers = new Map<number, number>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Re-renders when tasks are hidden or shown, and returns a filter for the visible ones. */
export function useVisibleTasks() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((t) => t + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return <T extends { id: number }>(list: T[]) => list.filter((t) => !hidden.has(t.id));
}

function flush(id: number) {
  timers.delete(id);
  api.deleteTask(id)
    .catch(() => toast('Could not delete the task'))
    .finally(() => {
      hidden.delete(id);
      changed();
      window.dispatchEvent(new Event('tasks-changed'));
    });
}

/** Deletes tasks with a few seconds to undo. */
export function deleteTasks(tasks: Task[]) {
  if (tasks.length === 0) return;
  tasks.forEach((t) => {
    hidden.add(t.id);
    timers.set(t.id, window.setTimeout(() => flush(t.id), 6000));
  });
  changed();
  toast(tasks.length === 1 ? `Deleted “${tasks[0].title}”` : `Deleted ${tasks.length} tasks`, {
    ms: 6000,
    undo: () => {
      tasks.forEach((t) => {
        clearTimeout(timers.get(t.id));
        timers.delete(t.id);
        hidden.delete(t.id);
      });
      changed();
    },
  });
}

// If the window closes during the undo time, finish the deletes. An iPhone app gets no goodbye when it is closed, so
// there it happens as soon as the app is left.
document.addEventListener('visibilitychange', () => {
  if (!isTouch || document.visibilityState !== 'hidden') return;
  timers.forEach((timer, id) => { clearTimeout(timer); flush(id); });
});
window.addEventListener('beforeunload', () => {
  if (isTouch) return;
  timers.forEach((timer, id) => {
    clearTimeout(timer);
    fetch(`/api/tasks/${id}`, { method: 'DELETE', keepalive: true });
  });
});

/** Moves a task to the day after its current day (or tomorrow), with Undo. */
export async function moveToNextDay(t: Task, today: string, after: () => void) {
  const from = t.plannedDate;
  const to = addDays(from && from >= today ? from : today, 1);
  await api.moveTask(t.id, { to: 'DAY', date: to });
  after();
  toast(`Moved “${t.title}” to the next day`, {
    undo: async () => {
      await api.moveTask(t.id, from ? { to: 'DAY', date: from } : { to: 'UNPLAN_DAY' });
      after();
    },
  });
}
