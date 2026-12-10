import type { Task } from '../api';

/**
 * A progress bar split by status: Done (blue, or the tone's colour), In Progress (green), To Do (grey).
 * tone gives a bar its own colours: teal for Today's Top 3, coral for Today's progress.
 */
export default function StatusProgress({ tasks, label, compact = false, tone }: { tasks: Task[]; label?: string; compact?: boolean; tone?: 'teal' | 'coral' }) {
  const live = tasks.filter((t) => t.status !== 'DROPPED');
  const total = live.length;
  const done = live.filter((t) => t.status === 'DONE').length;
  const doing = live.filter((t) => t.status === 'IN_PROGRESS').length;
  const pct = (n: number) => (total ? (n * 100) / total : 0);
  const percent = total ? Math.round(pct(done)) : 0;
  return (
    <div className={`status-progress ${compact ? 'compact' : ''} ${tone ? `tone-${tone}` : ''}`}>
      {!compact && (
        <div className="status-progress-head">
          <span>{label ?? 'Progress'}</span>
          <span><b>{percent}%</b> <span className="muted">· {done} of {total} done{doing ? `, ${doing} in progress` : ''}</span></span>
        </div>
      )}
      <div
        className="status-progress-bar"
        role="progressbar"
        aria-label={label ?? 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        title={`${done} done, ${doing} in progress, ${total - done - doing} to do`}
      >
        <span className="seg seg-done" style={{ width: `${pct(done)}%` }} />
        <span className="seg seg-progress" style={{ width: `${pct(doing)}%` }} />
      </div>
    </div>
  );
}
