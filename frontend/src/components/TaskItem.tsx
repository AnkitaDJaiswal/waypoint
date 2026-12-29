import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Task, TaskStatus } from '../api';
import { useCloseOutside } from '../hooks/useCloseOutside';
import { isTouch } from '../hooks/useTouchGrid';
import type { TaskContext } from '../hooks/useTaskContext';
import StatusIcon from './StatusIcon';

export type TaskAction = { label: string; run: () => void; danger?: boolean };
/** A small button shown on hover, such as "→ This Week". {@code tip} is its hover text. */
export type QuickButton = { label: string; tip: string; run: () => void; className?: string };

type Props = {
  task: Task;
  context: TaskContext;
  onToggle: (done: boolean) => void;
  actions?: TaskAction[];
  /** Offer a "pick a day" date field in the menu. */
  onPickDay?: (date: string) => void;
  star?: { on: boolean; toggle: () => void; label: string };
  draggable?: boolean;
  note?: string;
  /** Double-click the title to edit it. */
  onRename?: (title: string) => void;
  /** Show a To Do / In Progress / Done pill; clicking it moves to the next status. */
  onStatus?: (status: TaskStatus) => void;
  /** Extra drag handlers, for reordering lists. */
  dragProps?: React.HTMLAttributes<HTMLDivElement>;
  className?: string;
  /** Quick buttons shown on hover. */
  onNextDay?: () => void;
  onDelete?: () => void;
  /** More hover buttons, shown before ✎ (for example → This Week, 🏷). */
  quick?: QuickButton[];
  /** Hover text for the title, such as "Book check-up · Tag: Health". */
  tip?: string;
  /** Hide the coloured life-area line on the left (the Month Planner doesn't show it). */
  hideArea?: boolean;
  /** Show "1." "2." … before the checkbox, for a numbered list. */
  number?: number;
  /** "circle" draws the number in a filled blue circle without a dot, as for a week's Top 5. */
  numberStyle?: 'plain' | 'circle';
  /**
   * Show the round status sign (○ ◐ ✓ ✕) in front of the title instead of the checkbox, as on the Month Backlog and
   * Week Planning tabs. Clicking it calls onStatus with the next status.
   */
  statusIcon?: boolean;
  /** A small label after the title, such as "Week 3" on a planned task of the Month Backlog. */
  label?: string;
};

export const STATUS_LABEL: Record<TaskStatus, string> = { OPEN: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done', DROPPED: 'Cancelled' };
const NEXT: Record<TaskStatus, TaskStatus> = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN', DROPPED: 'OPEN' };

export function StatusPill({ status, onChange }: { status: TaskStatus; onChange?: (s: TaskStatus) => void }) {
  const cls = `status-pill status-${status.toLowerCase().replace('_', '-')}`;
  if (!onChange) return <span className={cls}>{STATUS_LABEL[status]}</span>;
  return (
    <button
      type="button"
      className={cls}
      title={`${STATUS_LABEL[status]}: click for ${STATUS_LABEL[NEXT[status]]}`}
      aria-label={`Status ${STATUS_LABEL[status]}. Change to ${STATUS_LABEL[NEXT[status]]}`}
      onClick={() => onChange(NEXT[status])}
    >
      {STATUS_LABEL[status]}
    </button>
  );
}

/** One task row: checkbox, title, where it comes from, status, and a small menu of moves. */
export default function TaskItem({
  task, context, onToggle, actions = [], onPickDay, star, draggable, note, onRename, onStatus, dragProps, className = '',
  onNextDay, onDelete, quick = [], tip, hideArea = false, number, numberStyle = 'plain', statusIcon = false, label,
}: Props) {
  const [open, setOpen] = useState(false);
  const menu = useCloseOutside<HTMLDivElement>(open, () => setOpen(false));
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const input = useRef<HTMLInputElement>(null);
  const goal = context.goalTitle(task);
  const color = context.areaColor(task);
  const done = task.status === 'DONE';
  // A phone has no room for small buttons on the row, so there they are lines in the ⋯ menu
  const menuActions: TaskAction[] = !isTouch ? actions : [
    ...(star ? [{ label: star.label, run: star.toggle }] : []),
    ...quick.map((q) => ({ label: q.tip, run: q.run })),
    ...actions,
  ];

  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const save = () => {
    setEditing(false);
    const t = title.trim();
    if (t && t !== task.title) onRename?.(t);
    else setTitle(task.title);
  };

  return (
    <div
      className={`task-item status-row-${task.status.toLowerCase().replace('_', '-')} ${done ? 'is-done' : ''} ${className}`}
      draggable={draggable && !editing && !isTouch}
      {...dragProps}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/task-id', String(task.id));
        e.dataTransfer.effectAllowed = 'move';
        dragProps?.onDragStart?.(e);
      }}
    >
      {number !== undefined && (numberStyle === 'circle'
        ? <span className="task-number rank-circle" aria-label={`Priority ${number}`}>{number}</span>
        : <span className="task-number" data-drag-handle>{number}.</span>)}
      {!hideArea && <span className="area-bar" style={{ background: color ?? 'var(--line)' }} aria-hidden />}
      {statusIcon
        ? <StatusIcon status={task.status} onChange={onStatus ?? ((st) => onToggle(st === 'DONE'))} />
        : task.status === 'DROPPED'
        // A cancelled task keeps its place in the list, like a crossed-out line in a notebook, but can't be ticked
        ? <span className="cancelled-mark" title="Cancelled. Use ⋯ → Bring Back to make it a to do again." aria-label="Cancelled">✕</span>
        : <input type="checkbox" checked={done} onChange={(e) => onToggle(e.target.checked)} aria-label={`Done: ${task.title}`} />}
      <div className="task-text">
        {editing ? (
          <input
            ref={input}
            className="task-edit"
            value={title}
            aria-label="Task title"
            onChange={(e) => setTitle(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
              if (e.key === 'Escape') { setTitle(task.title); setEditing(false); }
            }}
          />
        ) : (
          <span
            className="task-title"
            onDoubleClick={onRename ? () => setEditing(true) : undefined}
            title={[tip, onRename ? (isTouch ? 'Choose ⋯ → Edit Title to edit' : 'Double-click to edit') : null].filter(Boolean).join(' · ') || undefined}
          >
            {task.title}
          </span>
        )}
        {(goal || note) && !editing && (
          <span className="task-sub">
            {goal && <Link to={`/goals/${context.goalId(task)}`} className="goal-link">{goal}</Link>}
            {goal && note && ' · '}
            {note}
          </span>
        )}
      </div>
      {label && !editing && <span className="row-label">{label}</span>}
      {!isTouch && !editing && (onRename || onNextDay || onDelete || quick.length > 0) && (
        <span className="quick-tools">
          {quick.map((q) => (
            <button key={q.tip} type="button" className={q.className} title={q.tip} aria-label={q.tip} onClick={q.run}>{q.label}</button>
          ))}
          {onRename && <button title="Edit" aria-label={`Edit ${task.title}`} onClick={() => setEditing(true)}>✎</button>}
          {onNextDay && <button title="Carry forward to the next day" aria-label={`Carry ${task.title} forward to the next day`} onClick={onNextDay}>→</button>}
          {onDelete && <button title="Delete" aria-label={`Delete ${task.title}`} className="danger" onClick={onDelete}>🗑</button>}
        </span>
      )}
      {onStatus && !statusIcon && <StatusPill status={task.status} onChange={onStatus} />}
      {star && !isTouch && (
        <button className={`star ${star.on ? 'on' : ''}`} onClick={star.toggle} aria-pressed={star.on} title={star.label} aria-label={star.label}>
          {star.on ? '★' : '☆'}
        </button>
      )}
      {(menuActions.length > 0 || onPickDay || onRename || onDelete) && (
        <div className="menu" ref={menu}>
          <button className="menu-button" aria-haspopup="menu" aria-expanded={open} aria-label="Move or change task" onClick={() => setOpen(!open)}>⋯</button>
          {open && (
            <div className="menu-list" role="menu" onMouseLeave={() => setOpen(false)}>
              {onRename && <button role="menuitem" onClick={() => { setOpen(false); setEditing(true); }}>Edit Title</button>}
              {menuActions.map((a) => (
                <button key={a.label} role="menuitem" className={a.danger ? 'danger-link' : ''} onClick={() => { setOpen(false); a.run(); }}>
                  {a.label}
                </button>
              ))}
              {onDelete && <button role="menuitem" className="danger-link" onClick={() => { setOpen(false); onDelete(); }}>Delete Task</button>}
              {onPickDay && (
                <label className="menu-date">
                  Pick a day
                  <input type="date" onChange={(e) => { if (e.target.value) { setOpen(false); onPickDay(e.target.value); } }} />
                </label>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
