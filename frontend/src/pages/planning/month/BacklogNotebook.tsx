import { useState, type ReactNode } from 'react';
import type { BacklogColumn, BacklogSort, ListCounts, Task, TaskStatus } from '../../../api';
import { StatusKey } from '../../../components/StatusIcon';
import FoldButton from '../../../components/FoldButton';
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
const SORTS: { key: BacklogSort; label: string; tip: string }[] = [
  { key: 'LIST', label: 'List Order', tip: 'The notebook: every task in the order it was written' },
  { key: 'STATUS', label: 'Status', tip: 'One column per status: To Do, In Progress, Done, Cancelled' },
  { key: 'WEEK', label: 'Week', tip: 'One column per week, then the tasks not planned yet' },
];

/**
 * In plain words: the Month Backlog tab's list, drawn like the owner's notebook. One long numbered list (numbers
 * from the server's order) that runs down three pages. Each task has its round status sign in front; planned ones
 * are light yellow with a small "Week 3" tag; done and cancelled ones keep their place. New tasks are written at
 * the bottom, and only here: a week can only take tasks from this list.
 *
 * "Sort" cuts the same list into columns (by status, or by week); the server does the cutting, and every task
 * keeps its own number in every view. "Show" keeps only one status, in any sort.
 */
export default function BacklogNotebook({ monthName, list, counts, sort, onSort, columns, row, onAdd, onDropTask }: {
  monthName: string;
  /** Every task of the list, in list order (cancelled ones included). */
  list: Task[];
  counts: ListCounts;
  sort: BacklogSort;
  onSort: (sort: BacklogSort) => void;
  /** The columns for the Status and Week sorts, from the server (not used for List Order). */
  columns: BacklogColumn[] | null;
  /** Draws one numbered row with all its usual actions. */
  row: (t: Task, number: number) => ReactNode;
  onAdd: (title: string) => void;
  /** A task dropped on the list: taken out of its week, or brought in from an earlier month. */
  onDropTask: (id: number) => void;
}) {
  const [filter, setFilter] = useState<ListFilter>('ALL');
  const [title, setTitle] = useState('');
  const [folded, setFolded] = useState(false);
  const shown = (t: Task) => filter === 'ALL' || t.status === filter;
  const numbered = list.map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => shown(t));
  const pages = 3;
  const perPage = Math.max(1, Math.ceil(numbered.length / pages));
  const split = Array.from({ length: pages }, (_, p) => numbered.slice(p * perPage, (p + 1) * perPage));
  const board = sort !== 'LIST' && columns;

  return (
    <DropZone className={`panel accent-blue notebook ${folded ? 'is-folded' : ''}`} label="Backlog Tasks List" onDropTask={onDropTask}>
      <div className="notebook-head">
        <h2 className="notebook-title">Backlog Tasks List{list.length === 0 && <span className="muted small"> (Not Yet Planned)</span>}</h2>
        <span className="card-count" title="Tasks planned into a week, out of all tasks that are not cancelled">
          {counts.active ? `${counts.planned}/${counts.active} Tasks Planned` : '0 tasks'}
        </span>
        {list.length > 0 && !folded && <StatusKey />}
        <FoldButton folded={folded} onToggle={() => setFolded(!folded)} what="the Backlog Tasks List" />
      </div>
      {!folded && <>
      {list.length > 0 && (
        <div className="show-filter" role="group" aria-label="Show and sort tasks">
          <span className="muted small">Show</span>
          <div className="filter-switch">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)} title={`Show ${f.label === 'All' ? 'every task' : `only ${f.label} tasks`}`}>
                {f.label} <i>{f.count(counts)}</i>
              </button>
            ))}
          </div>
          <span className="muted small sort-label">Sort</span>
          <div className="filter-switch">
            {SORTS.map((s) => (
              <button key={s.key} type="button" className={sort === s.key ? 'on' : ''} aria-pressed={sort === s.key}
                onClick={() => onSort(s.key)} title={s.tip}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {list.length === 0 ? (
        <p className="empty">Write {monthName}'s first task below. Then plan it on the Week Planning tab.</p>
      ) : board ? (
        <div className="backlog-board" style={{ gridTemplateColumns: `repeat(${board.length}, minmax(0, 1fr))` }}>
          {board.map((c) => {
            const tasks = c.tasks.filter((n) => shown(n.task));
            return (
              <div key={c.key} className="board-column" aria-label={c.title}>
                <div className="board-head">
                  <span><b>{c.title}</b>{c.subtitle && <small> {c.subtitle}</small>}</span>
                  <span className="card-count">{tasks.length}</span>
                </div>
                {tasks.length === 0 ? <p className="empty small">Nothing here</p> : tasks.map((n) => row(n.task, n.number))}
              </div>
            );
          })}
        </div>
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
      <p className="muted small">Click a status sign to change it. A yellow “Week 3” tag = already in that week; plan weeks on the Week Planning tab.</p>
      </>}
    </DropZone>
  );
}
