import { useEffect, useRef, useState } from 'react';
import { api, isActive, type Task } from '../../api';

/**
 * In plain words: the "+ Add Priority" button. Pick a task from this week or the month's Backlog Tasks List.
 * A week can only take tasks that are already on the list, so inside a week there is no "create" option
 * (onCreate is left out). The small version is a light button, used inside a week.
 */
export default function AddPriority({ week, month, weekTasks, onPick, onCreate, small }: {
  week: string;
  small?: boolean;
  month: string;
  weekTasks: Task[];
  onPick: (taskId: number) => void;
  /** Only where a brand-new task is allowed. Leave it out to allow picking only. */
  onCreate?: (title: string) => void;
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
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim() && onCreate) { onCreate(text.trim()); setText(''); setOpen(false); } }}>
            <input autoFocus placeholder={onCreate ? 'Type a new task, or search below' : 'Search the Backlog Tasks List'} value={text} onChange={(e) => setText(e.target.value)} />
          </form>
          {onCreate && text.trim() && <button className="picker-item new" onClick={() => { onCreate(text.trim()); setText(''); setOpen(false); }}>+ Create “{text.trim()}” as a priority</button>}
          {!onCreate && <div className="picker-empty">New tasks go on the Backlog Tasks List first.</div>}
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
