import { useEffect, useState } from 'react';
import type { NumberedTask, Task, WeekSection } from '../../../api';
import StatusIcon from '../../../components/StatusIcon';

/**
 * In plain words: the "☰ Pick From Backlog" side panel on the Week Planning tab. It lists the month's backlog
 * tasks that are in no week yet and still need work, each with its list number. Tick some and send them to the
 * week's Top 5 or Other Important Tasks, or drag one straight onto a day. Close with ✕ or Esc.
 */
export default function PickFromBacklog({ section, tasks, onSend, onClose, dragProps }: {
  /** Which box the panel was opened from: the ticked tasks go there. */
  section: WeekSection;
  /** From the server: only tasks in no week yet, to do or in progress. */
  tasks: NumberedTask[];
  onSend: (ids: number[], section: WeekSection) => void;
  onClose: () => void;
  /** Drag handlers so a task can be dropped on a day, the Top 5 or Other Tasks. */
  dragProps: (t: Task) => React.HTMLAttributes<HTMLDivElement>;
}) {
  const [ticked, setTicked] = useState<number[]>([]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  // A task that was just planned leaves the list, so it can't stay ticked
  useEffect(() => setTicked((now) => now.filter((id) => tasks.some((n) => n.task.id === id))), [tasks]);

  const toggle = (id: number) => setTicked(ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id]);
  const send = (section: WeekSection) => {
    onSend(ticked, section);
    setTicked([]);
  };

  return (
    <aside className="pick-panel" aria-label="Pick From Backlog">
      <div className="pick-head">
        <h2>Pick for {section === 'TOP_FIVE' ? 'Week Top 5' : 'Other Important Tasks'}</h2>
        <button type="button" className="icon-button" onClick={onClose} title="Close (Esc)" aria-label="Close">✕</button>
      </div>
      <p className="muted small">Tasks from the Month Backlog that are not in any week yet. Tick some and press the button below, or drag one straight onto a day.</p>
      <div className="pick-list">
        {tasks.length === 0 && <p className="empty small">Every task of the list is already in a week.</p>}
        {tasks.map(({ number, task }) => (
          <div key={task.id} className={`pick-row ${ticked.includes(task.id) ? 'is-ticked' : ''}`} draggable
            {...dragProps(task)}
            onDragStart={(e) => { e.dataTransfer.setData('text/task-id', String(task.id)); dragProps(task).onDragStart?.(e); }}>
            <input type="checkbox" checked={ticked.includes(task.id)} onChange={() => toggle(task.id)} aria-label={`Pick ${task.title}`} />
            <span className="task-number">{number}.</span>
            <StatusIcon status={task.status} />
            <span className="pick-title" title={`${task.title} · Drag onto a day, or tick it`} onClick={() => toggle(task.id)}>{task.title}</span>
          </div>
        ))}
      </div>
      <div className="pick-foot">
        <span className="card-count">{ticked.length} ticked</span>
        <span className="spacer" />
        <button type="button" className="primary" disabled={ticked.length === 0} onClick={() => send(section)}
          title={section === 'TOP_FIVE' ? 'Add the ticked tasks to the Week Top 5 (the rest join Other Tasks when it is full)' : 'Add the ticked tasks to Other Important Tasks'}>
          → Add to {section === 'TOP_FIVE' ? 'Top 5' : 'Other Tasks'}
        </button>
      </div>
    </aside>
  );
}
