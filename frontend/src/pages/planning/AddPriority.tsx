import { useEffect, useRef, useState } from 'react';
import { api, isActive, type Task } from '../../api';

/**
 * In plain words: the "+ Add Priority" button. Pick a task from this week or the Month Planner, or type a new one.
 * The small version is a light button, used inside a week card.
 */
export default function AddPriority({ week, month, weekTasks, onPick, onCreate, small }: {
  week: string;
  small?: boolean;
  month: string;
  weekTasks: Task[];
  onPick: (taskId: number) => void;
  onCreate: (title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [backlog, setBacklog] = useState<Task[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    api.monthPlan(month).then((b) => setBacklog(b.tasks.filter((t) => !t.plannedWeek && isActive(t.status)))).catch(() => undefined);
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open, month, week]);

  const q = text.trim().toLowerCase();
  const match = (t: Task) => !q || t.title.toLowerCase().includes(q);
  const pick = (id: number) => { setOpen(false); setText(''); onPick(id); };

  return (
    <div className="add-priority" ref={box}>
      <button type="button" className={small ? 'add-priority-small' : 'primary'} title="Add a task to this week's Top 5" onClick={() => setOpen(!open)} aria-expanded={open}>+ Add Priority</button>
      {open && (
        <div className="picker" role="dialog" aria-label="Add a top 5 priority">
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onCreate(text.trim()); setText(''); setOpen(false); } }}>
            <input autoFocus placeholder="Type a new task, or search below" value={text} onChange={(e) => setText(e.target.value)} />
          </form>
          {text.trim() && <button className="picker-item new" onClick={() => { onCreate(text.trim()); setText(''); setOpen(false); }}>+ Create “{text.trim()}” as a priority</button>}
          <div className="picker-group">This week</div>
          {weekTasks.filter(match).length === 0 && <div className="picker-empty">Nothing else planned this week</div>}
          {weekTasks.filter(match).map((t) => <button key={t.id} className="picker-item" onClick={() => pick(t.id)}>{t.title}</button>)}
          <div className="picker-group">Month’s Backlog List</div>
          {backlog.filter(match).length === 0 && <div className="picker-empty">No unplanned backlog tasks</div>}
          {backlog.filter(match).map((t) => <button key={t.id} className="picker-item" onClick={() => pick(t.id)}>{t.title}</button>)}
        </div>
      )}
    </div>
  );
}
