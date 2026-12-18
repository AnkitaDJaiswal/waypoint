import type { TaskStatus } from '../api';

const LABEL: Record<TaskStatus, string> = { OPEN: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done', DROPPED: 'Cancelled' };
/** Clicking moves a task on: To Do → In Progress → Done → To Do. A cancelled task comes back as To Do. */
const NEXT: Record<TaskStatus, TaskStatus> = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN', DROPPED: 'OPEN' };
const MARK: Record<TaskStatus, string> = { OPEN: '', IN_PROGRESS: '', DONE: '✓', DROPPED: '✕' };

/**
 * In plain words: the small round status sign in front of a task on the Month Backlog and Week Planning tabs:
 * ○ To Do, ◐ In Progress (green), ✓ Done (blue), ✕ Cancelled (red). Hovering shows the word; clicking moves the
 * task to the next status. Without {@code onChange} it is only a picture (used in the key above the list).
 */
export default function StatusIcon({ status, onChange, title }: { status: TaskStatus; onChange?: (s: TaskStatus) => void; title?: string }) {
  const cls = `status-icon is-${status.toLowerCase().replace('_', '-')}`;
  if (!onChange) return <i className={cls} title={LABEL[status]} aria-label={LABEL[status]}>{MARK[status]}</i>;
  const tip = `${LABEL[status]}: click for ${LABEL[NEXT[status]]}`;
  return (
    <button type="button" className={cls} title={title ? `${title} · ${tip}` : tip} aria-label={`Status ${LABEL[status]}. Change to ${LABEL[NEXT[status]]}`}
      onClick={() => onChange(NEXT[status])}>
      {MARK[status]}
    </button>
  );
}

/** The key above the Month Backlog list: what each sign means. */
export function StatusKey() {
  return (
    <span className="status-key" aria-label="What the status signs mean">
      {(['OPEN', 'IN_PROGRESS', 'DONE', 'DROPPED'] as TaskStatus[]).map((s) => (
        <span key={s}><StatusIcon status={s} />{LABEL[s]}</span>
      ))}
    </span>
  );
}
