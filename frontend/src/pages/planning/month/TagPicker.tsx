import { useEffect } from 'react';
import type { LifeArea, Task } from '../../../api';

/**
 * Picks a task's tag: one of the life areas, or No Tag. Tags are never shown on the page,
 * only in a task's hover text, so this small window is the one place to see and change them.
 */
export default function TagPicker({ task, areas, onPick, onClose }: {
  task: Task;
  areas: LifeArea[];
  onPick: (lifeAreaId: number | null) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog tag-dialog" role="dialog" aria-label="Pick a tag" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Tag for “{task.title}”</h2>
        <p className="muted small">Tags only show when you hover over a task.</p>
        {areas.filter((a) => !a.archived).map((a) => (
          <button key={a.id} type="button" className={`picker-item ${task.lifeAreaId === a.id ? 'on' : ''}`} onClick={() => onPick(a.id)}>
            {task.lifeAreaId === a.id ? '✓ ' : ''}{a.name}
          </button>
        ))}
        <button type="button" className={`picker-item ${task.lifeAreaId === null ? 'on' : ''}`} onClick={() => onPick(null)}>
          {task.lifeAreaId === null ? '✓ ' : ''}No Tag
        </button>
      </div>
    </div>
  );
}
