import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Task } from '../api';
import type { TaskContext } from '../hooks/useTaskContext';

export type TaskAction = { label: string; run: () => void; danger?: boolean };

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
};

/** One task row: checkbox, title, where it comes from, and a small menu of moves. */
export default function TaskItem({ task, context, onToggle, actions = [], onPickDay, star, draggable, note }: Props) {
  const [open, setOpen] = useState(false);
  const goal = context.goalTitle(task);
  const color = context.areaColor(task);
  const done = task.status === 'DONE';

  return (
    <div
      className={`task-item ${done ? 'is-done' : ''}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/task-id', String(task.id));
        e.dataTransfer.effectAllowed = 'move';
      }}
    >
      <span className="area-bar" style={{ background: color ?? 'var(--line)' }} aria-hidden />
      <input type="checkbox" checked={done} onChange={(e) => onToggle(e.target.checked)} aria-label={`Done: ${task.title}`} />
      <div className="task-text">
        <span className="task-title">{task.title}</span>
        {(goal || note) && (
          <span className="task-sub">
            {goal && <Link to={`/goals/${context.goalId(task)}`} className="goal-link">{goal}</Link>}
            {goal && note && ' · '}
            {note}
          </span>
        )}
      </div>
      {star && (
        <button className={`star ${star.on ? 'on' : ''}`} onClick={star.toggle} aria-pressed={star.on} title={star.label} aria-label={star.label}>
          {star.on ? '★' : '☆'}
        </button>
      )}
      {(actions.length > 0 || onPickDay) && (
        <div className="menu">
          <button className="menu-button" aria-haspopup="menu" aria-expanded={open} aria-label="Move or change task" onClick={() => setOpen(!open)}>⋯</button>
          {open && (
            <div className="menu-list" role="menu" onMouseLeave={() => setOpen(false)}>
              {actions.map((a) => (
                <button key={a.label} role="menuitem" className={a.danger ? 'danger-link' : ''} onClick={() => { setOpen(false); a.run(); }}>
                  {a.label}
                </button>
              ))}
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
