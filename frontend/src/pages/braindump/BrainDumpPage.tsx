import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, aiApi, api, formatMonthLong, todayIso, type BrainDumpEntry, type BrainDumpSuggestion, type LifeArea } from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';
import GoalForm from '../goals/GoalForm';

type View = 'inbox' | 'notes' | 'done';
type Converting = { id: number; kind: 'task' | 'goal' } | null;

const STATUS_TEXT = { TASK: 'Became a task', GOAL: 'Became a goal', DISMISSED: 'Dismissed', NOTE: 'Note', NEW: 'Inbox' } as const;

function when(createdAt: string) {
  const [date, time] = createdAt.split('T');
  const today = todayIso();
  return date === today ? `Today ${time}` : `${date} ${time}`;
}

export default function BrainDumpPage() {
  const [view, setView] = useState<View>('inbox');
  const [entries, setEntries] = useState<BrainDumpEntry[]>([]);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [text, setText] = useState('');
  const [converting, setConverting] = useState<Converting>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Record<number, BrainDumpSuggestion>>({});
  const aiReady = useAiReady();

  const suggest = async (id: number) => {
    const s = await aiApi.brainDump(id);
    setSuggestions((all) => ({ ...all, [id]: s }));
  };
  const forget = (id: number) => setSuggestions(({ [id]: _, ...rest }) => rest);
  const sortInbox = async () => {
    for (const e of entries.filter((x) => x.status === 'NEW' && !suggestions[x.id])) await suggest(e.id);
  };
  const areaName = (id: number | null) => areas.find((a) => a.id === id)?.name;

  const load = useCallback(() => api.brainDump(view).then(setEntries).catch((e: Error) => setError(e.message)), [view]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.lifeAreas().then(setAreas).catch(() => undefined);
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      setConverting(null);
    } catch (e) {
      setError((e as Error).message);
    }
    window.dispatchEvent(new Event('braindump-changed'));
    await load();
  };

  return (
    <section>
      <h1>My Brain Dump</h1>
      <p className="muted">Write whatever is on your mind. Later, turn each thought into a task or a goal, keep it as a note, or let it go.</p>

      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          run(async () => {
            await api.capture(text);
            setText('');
            setView('inbox');
          });
        }}
      >
        <textarea
          rows={4}
          autoFocus
          placeholder="I should really start saving for a trip next year, and I keep forgetting to call Mum on Sundays…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit();
          }}
        />
        <div className="actions">
          <button type="submit" className="primary" disabled={!text.trim()}>Save</button>
          <span className="muted small">Cmd+Enter to save</span>
        </div>
      </form>

      <div className="tabs" role="tablist">
        {(['inbox', 'notes', 'done'] as View[]).map((v) => (
          <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>
            {v === 'inbox' ? 'Inbox' : v === 'notes' ? 'Notes' : 'Processed'}
          </button>
        ))}
      </div>

      {aiReady && view === 'inbox' && entries.some((e) => e.status === 'NEW' && !suggestions[e.id]) && (
        <div className="actions">
          <AiButton label="Suggest for the whole inbox" busyLabel="Reading your notes…" onClick={sortInbox} />
          <span className="muted small">The local AI reads each thought and suggests what it could become. You decide.</span>
        </div>
      )}

      {error && <div className="card error">{error}</div>}
      {entries.length === 0 && (
        <p className="empty">{view === 'inbox' ? 'Inbox is empty. Nice.' : view === 'notes' ? 'No notes kept yet.' : 'Nothing processed yet.'}</p>
      )}

      {entries.map((e) => (
        <div key={e.id} className="card entry">
          <div className="entry-meta muted small">
            {when(e.createdAt)}
            {e.status !== 'NEW' && e.status !== 'NOTE' && <> · {STATUS_TEXT[e.status]}</>}
            {e.goalId && <> · <Link to={`/goals/${e.goalId}`}>open goal</Link></>}
          </div>
          <p className="entry-text">{e.text}</p>

          {converting?.id === e.id && converting.kind === 'task' && (
            <ToTaskForm entry={e} areas={areas} suggestion={suggestions[e.id]} onCancel={() => setConverting(null)} onSubmit={(t) => run(() => api.entryToTask(e.id, t))} />
          )}
          {converting?.id === e.id && converting.kind === 'goal' && (
            <GoalForm
              areas={areas}
              initial={{
                lifeAreaId: suggestions[e.id]?.lifeAreaId ?? areas.find((a) => !a.archived)?.id ?? 1,
                year: new Date().getFullYear(),
                title: suggestions[e.id]?.kind === 'GOAL' ? suggestions[e.id].title : firstLine(e.text),
                description: e.text,
                metricUnit: '',
                startValue: 0,
                targetValue: null,
                deadline: `${new Date().getFullYear()}-12-31`,
              }}
              submitLabel="Create goal"
              onCancel={() => setConverting(null)}
              onSubmit={async (input, milestones) => {
                const goal = await api.createGoal(input);
                await api.addMilestones(goal.summary.id, milestones);
                await run(() => api.entryToGoal(e.id, goal.summary.id));
              }}
            />
          )}

          {converting?.id !== e.id && e.status === 'NEW' && suggestions[e.id] && (
            <SuggestionBox
              s={suggestions[e.id]}
              area={areaName(suggestions[e.id].lifeAreaId)}
              onAcceptTask={() => run(() => api.entryToTask(e.id, {
                title: suggestions[e.id].title,
                lifeAreaId: suggestions[e.id].lifeAreaId,
                backlogMonth: suggestions[e.id].backlogMonth,
                plannedDate: suggestions[e.id].plannedDate,
              }))}
              onEdit={() => setConverting({ id: e.id, kind: suggestions[e.id].kind === 'GOAL' ? 'goal' : 'task' })}
              onNote={() => run(() => api.entryAsNote(e.id))}
              onDismiss={() => forget(e.id)}
            />
          )}

          {converting?.id !== e.id && !(e.status === 'NEW' && suggestions[e.id]) && (
            <div className="actions">
              {(e.status === 'NEW' || e.status === 'NOTE') && (
                <>
                  <button onClick={() => setConverting({ id: e.id, kind: 'task' })}>Make Task</button>
                  <button onClick={() => setConverting({ id: e.id, kind: 'goal' })}>Make Goal</button>
                </>
              )}
              {e.status === 'NEW' && <button onClick={() => run(() => api.entryAsNote(e.id))}>Keep as Note</button>}
              {e.status === 'NEW' && <button onClick={() => run(() => api.dismissEntry(e.id))}>Dismiss</button>}
              {e.status === 'NEW' && aiReady && !suggestions[e.id] && <AiButton label="Suggest" busyLabel="Reading…" onClick={() => suggest(e.id)} />}
              {e.status !== 'NEW' && <button onClick={() => run(() => api.reopenEntry(e.id))}>Back to Inbox</button>}
              {e.status !== 'NEW' && <button className="danger-link" onClick={() => run(() => api.deleteEntry(e.id))}>Delete</button>}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

function firstLine(text: string) {
  const line = text.split('\n')[0].trim();
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
}

type TaskInput = { title: string; lifeAreaId: number | null; backlogMonth: string | null; plannedDate: string | null };

function ToTaskForm({ entry, areas, suggestion, onSubmit, onCancel }: {
  entry: BrainDumpEntry; areas: LifeArea[]; suggestion?: BrainDumpSuggestion; onSubmit: (t: TaskInput) => void; onCancel: () => void;
}) {
  const fromAi = suggestion?.kind === 'TASK' ? suggestion : undefined;
  const [title, setTitle] = useState(fromAi?.title ?? firstLine(entry.text));
  const [when, setWhen] = useState<'today' | 'month' | 'next' | 'day'>(fromAi?.plannedDate ? 'today' : fromAi?.when === 'NEXT_MONTH' ? 'next' : 'month');
  const [date, setDate] = useState(todayIso());
  const [areaId, setAreaId] = useState(fromAi?.lifeAreaId ? String(fromAi.lifeAreaId) : '');

  return (
    <form
      className="inline-form add-row"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          title,
          lifeAreaId: areaId ? Number(areaId) : null,
          backlogMonth: when === 'month' ? todayIso().slice(0, 7) : when === 'next' ? addMonths(todayIso().slice(0, 7), 1) : null,
          plannedDate: when === 'today' ? todayIso() : when === 'day' ? date : null,
        });
      }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Task title" autoFocus />
      <select value={when} onChange={(e) => setWhen(e.target.value as typeof when)} aria-label="When">
        <option value="month">This month's backlog</option>
        <option value="next">Next month's backlog</option>
        <option value="today">Today</option>
        <option value="day">A specific day</option>
      </select>
      {when === 'day' && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Day" />}
      <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Life area">
        <option value="">No area</option>
        {areas.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <button type="submit" className="primary" disabled={!title.trim()}>Create Task</button>
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}

const WHEN_TEXT = { TODAY: 'for today', THIS_MONTH: 'for this month', NEXT_MONTH: 'for next month' } as const;

function SuggestionBox({ s, area, onAcceptTask, onEdit, onNote, onDismiss }: {
  s: BrainDumpSuggestion; area?: string; onAcceptTask: () => void; onEdit: () => void; onNote: () => void; onDismiss: () => void;
}) {
  const where = s.kind === 'TASK' && s.when ? (s.backlogMonth && s.when === 'NEXT_MONTH' ? `for ${formatMonthLong(s.backlogMonth)}` : WHEN_TEXT[s.when]) : '';
  return (
    <div className="ai-box">
      <span className="ai-label">Local AI suggests</span>
      <div>
        {s.kind === 'TASK' && <>A task {where}{area && <> in <b>{area}</b></>}: <b>{s.title}</b></>}
        {s.kind === 'GOAL' && <>A goal{area && <> in <b>{area}</b></>}: <b>{s.title}</b></>}
        {s.kind === 'NOTE' && <>Keep it as a note. Nothing to do right now.</>}
      </div>
      {s.reason && <div className="muted small">{s.reason}</div>}
      <div className="actions">
        {s.kind === 'TASK' && <button className="primary" onClick={onAcceptTask}>Create This Task</button>}
        {s.kind === 'TASK' && <button onClick={onEdit}>Edit First</button>}
        {s.kind === 'GOAL' && <button className="primary" onClick={onEdit}>Make This a Goal</button>}
        {s.kind === 'NOTE' && <button className="primary" onClick={onNote}>Keep as Note</button>}
        <button onClick={onDismiss}>Not This</button>
      </div>
    </div>
  );
}
