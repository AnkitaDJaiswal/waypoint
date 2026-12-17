import { useState, type ReactNode } from 'react';
import type { ListCounts, Task, TaskStatus } from '../../../api';
import DropZone from '../../../components/DropZone';

/** The Show filter under the list title. Numbers stay the task's own, whatever is shown. */
export type ListFilter = 'ALL' | TaskStatus;
const FILTERS: { key: ListFilter; label: string; count: (c: ListCounts) => number }[] = [
  { key: 'ALL', label: 'All', count: (c) => c.all },
  { key: 'OPEN', label: 'To Do', count: (c) => c.toDo },
  { key: 'IN_PROGRESS', label: 'In Progress', count: (c) => c.inProgress },
  { key: 'DONE', label: 'Done', count: (c) => c.done },
  { key: 'DROPPED', label: 'Cancelled', count: (c) => c.cancelled },
];

/**
 * In plain words: the Backlog Tasks List drawn like the owner's notebook. One long numbered list (numbers from
 * the server's order) that runs down the left page and on to the right page; with the week box hidden it uses
 * three pages. Done tasks keep their place with a blue tick, cancelled ones keep their place with a red ✕,
 * planned ones are light yellow. New tasks are written at the bottom, and only here: a week can only take
 * tasks from this list.
 */
export default function BacklogNotebook({ monthName, list, counts, pages, weekHidden, onShowWeek, row, onAdd, onDropTask }: {
  monthName: string;
  /** Every task of the list, in list order (cancelled ones included). */
  list: Task[];
  counts: ListCounts;
  /** 2 beside the week box, 3 when the week box is hidden. */
  pages: 2 | 3;
  weekHidden: boolean;
  onShowWeek: () => void;
  /** Draws one numbered row with all its usual actions. */
  row: (t: Task, number: number) => ReactNode;
  onAdd: (title: string) => void;
  /** A task dropped on the list: taken out of its week, or brought in from an earlier month. */
  onDropTask: (id: number) => void;
}) {
  const [filter, setFilter] = useState<ListFilter>('ALL');
  const [title, setTitle] = useState('');
  const numbered = list.map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => filter === 'ALL' || t.status === filter);
  const perPage = Math.max(1, Math.ceil(numbered.length / pages));
  const split = Array.from({ length: pages }, (_, p) => numbered.slice(p * perPage, (p + 1) * perPage));

  return (
    <DropZone className="panel accent-blue notebook" label="Backlog Tasks List" onDropTask={onDropTask}>
      <div className="notebook-head">
        <h2 className="notebook-title">Backlog Tasks List{list.length === 0 && <span className="muted small"> (Not Yet Planned)</span>}</h2>
        <span className="card-count" title="Tasks planned into a week, out of all tasks that are not cancelled">
          {counts.active ? `${counts.planned}/${counts.active} Tasks Planned` : '0 tasks'}
        </span>
        {weekHidden && (
          <button type="button" className="backlog-toggle" onClick={onShowWeek} title="Show the week box again" aria-label="Show the week box again">☰</button>
        )}
      </div>
      {list.length > 0 && (
        <div className="show-filter" role="group" aria-label="Show tasks">
          <span className="muted small">Show</span>
          <div className="filter-switch">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)} title={`Show ${f.label === 'All' ? 'every task' : `only ${f.label} tasks`}`}>
                {f.label} <i>{f.count(counts)}</i>
              </button>
            ))}
          </div>
        </div>
      )}
      {list.length === 0 ? (
        <p className="empty">Write {monthName}'s first task below. Then drag it into a week.</p>
      ) : numbered.length === 0 ? (
        <p className="empty">No tasks with this status.</p>
      ) : (
        <div className={`notebook-pages pages-${pages}`}>
          {split.map((page, p) => (
            <div key={p} className="notebook-page">{page.map(({ t, n }) => row(t, n))}</div>
          ))}
        </div>
      )}
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { onAdd(title.trim()); setTitle(''); } }}>
        <input placeholder={`Add a task to ${monthName}'s list`} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New task" />
        <button type="submit">Add Task</button>
      </form>
      <p className="muted small">Drag a task into the week's Top 5 or Other Important Tasks. Light yellow = already in a week.</p>
    </DropZone>
  );
}
