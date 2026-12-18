import { useEffect, useState } from 'react';
import { aiApi, formatDate, routinesApi, todayIso, type GoalInput, type GoalSource, type LifeArea, type ProgressBy, type SmartGoalDraft } from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';

export type NewMilestone = { title: string; targetDate: string | null };

type Props = {
  areas: LifeArea[];
  initial: GoalInput;
  submitLabel: string;
  onSubmit: (input: GoalInput, milestones: NewMilestone[]) => Promise<void>;
  onCancel: () => void;
};

const toNumber = (s: string) => (s.trim() === '' ? null : Number(s));

/** Create or edit a goal. The hints walk through the SMART questions. */
export default function GoalForm({ areas, initial, submitLabel, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState({
    ...initial,
    startValue: initial.startValue?.toString() ?? '0',
    targetValue: initial.targetValue?.toString() ?? '',
    deadline: initial.deadline ?? '',
    progressBy: initial.progressBy ?? 'VALUE',
    source: initial.source ?? 'ENTRIES',
    sourceRoutineId: initial.sourceRoutineId ?? null,
  });
  const [routines, setRoutines] = useState<{ id: number; name: string }[]>([]);
  useEffect(() => {
    if (form.source !== 'ROUTINE' || routines.length > 0) return;
    routinesApi.month(todayIso().slice(0, 7)).then((m) => setRoutines(m.routines.map((r) => ({ id: r.id, name: r.name })))).catch(() => undefined);
  }, [form.source, routines.length]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const aiReady = useAiReady();
  const [draft, setDraft] = useState<SmartGoalDraft | null>(null);
  const [addMilestones, setAddMilestones] = useState(true);

  const makeSmart = async () => {
    const idea = [form.title, form.description].filter((x) => x && x.trim()).join('\n');
    if (!idea.trim()) throw new Error('Write your goal idea in the Goal box first');
    const d = await aiApi.smartGoal(idea, Number(form.lifeAreaId), Number(form.year));
    setDraft(d);
    setForm((f) => ({
      ...f,
      title: d.title,
      description: d.description ?? f.description,
      metricUnit: d.metricUnit,
      startValue: String(d.startValue ?? 0),
      targetValue: d.targetValue === null ? '' : String(d.targetValue),
      deadline: d.deadline,
    }));
  };
  const set = (key: string, value: string | number | null) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.targetValue !== '' && Number.isNaN(Number(form.targetValue))) {
      setError('Target must be a number');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        lifeAreaId: Number(form.lifeAreaId),
        year: Number(form.year),
        title: form.title,
        description: form.description,
        metricUnit: form.metricUnit,
        startValue: toNumber(form.startValue),
        targetValue: toNumber(form.targetValue),
        deadline: form.deadline || null,
        progressBy: form.progressBy,
        source: form.source,
        sourceRoutineId: form.source === 'ROUTINE' ? form.sourceRoutineId : null,
      }, draft && addMilestones ? draft.milestones : []);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <div className="row">
        <label>
          Life area
          <select value={form.lifeAreaId} onChange={(e) => set('lifeAreaId', Number(e.target.value))}>
            {areas.filter((a) => !a.archived || a.id === initial.lifeAreaId).map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
        <label className="narrow">
          Year
          <input type="number" value={form.year} onChange={(e) => set('year', Number(e.target.value))} />
        </label>
      </div>

      <label>
        Goal
        <input
          autoFocus
          value={form.title}
          placeholder="Run 500 km this year"
          onChange={(e) => set('title', e.target.value)}
        />
        <span className="hint"><b>Specific:</b> say exactly what you will achieve, in a few words.</span>
      </label>
      {aiReady && (
        <div className="actions">
          <AiButton label={draft ? 'Try Again' : 'Make It SMART'} busyLabel="Writing a SMART goal…" onClick={makeSmart} />
          {!draft && <span className="muted small">Write a rough idea above, and the local AI fills in the number, unit, date and plan.</span>}
        </div>
      )}
      {draft && (
        <div className="ai-box">
          <span className="ai-label">Suggested by local AI · edit anything</span>
          {draft.explanation && <p style={{ margin: '0 0 6px' }}>{draft.explanation}</p>}
          {draft.milestones.length > 0 && (
            <>
              <label className="inline-check">
                <input type="checkbox" checked={addMilestones} onChange={(e) => setAddMilestones(e.target.checked)} />
                <span>Also add these milestones</span>
              </label>
              <ol>
                {draft.milestones.map((m, i) => (
                  <li key={i}>{m.title}{m.targetDate && <span className="muted"> · {formatDate(m.targetDate)}</span>}</li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}

      <div className="row">
        <label className="narrow">
          Start
          <input inputMode="decimal" value={form.startValue} onChange={(e) => set('startValue', e.target.value)} />
        </label>
        <label className="narrow">
          Target
          <input inputMode="decimal" value={form.targetValue} placeholder="500" onChange={(e) => set('targetValue', e.target.value)} />
        </label>
        <label className="narrow">
          Unit
          <input value={form.metricUnit} placeholder="km" onChange={(e) => set('metricUnit', e.target.value)} />
        </label>
        <label>
          Deadline
          <input type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} />
        </label>
      </div>
      <span className="hint">
        <b>Measurable</b> and <b>Time-bound:</b> a number to reach and a date. Leave the target empty for a yes/no goal.
      </span>

      <div className="row">
        <label>
          Count progress by
          <select value={form.progressBy} onChange={(e) => set('progressBy', e.target.value as ProgressBy)}>
            <option value="VALUE">Start to target</option>
            <option value="MILESTONES">Milestones (each an equal share)</option>
          </select>
        </label>
        <label>
          The number comes from
          <select value={form.source} onChange={(e) => set('source', e.target.value as GoalSource)}>
            <option value="ENTRIES">Numbers I type here</option>
            <option value="ROUTINE">A routine's ticks this year</option>
            <option value="WEIGHT">My Health check-in: weight</option>
            <option value="WAIST">My Health check-in: waist</option>
            <option value="REVIEWS">My Health monthly reviews</option>
          </select>
        </label>
        {form.source === 'ROUTINE' && (
          <label>
            Routine
            <select value={form.sourceRoutineId ?? ''} onChange={(e) => set('sourceRoutineId', e.target.value ? Number(e.target.value) : null)}>
              <option value="">Pick a routine</option>
              {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <span className="hint">
        With <b>Milestones</b>, 4 quarterly milestones are worth 25% each; give each one a target number and a missed one
        still counts the part you did.
      </span>

      <label>
        Why it matters, and how you'll get there
        <textarea
          rows={3}
          value={form.description}
          placeholder="Running 3 times a week, about 10 km each week, so I feel fit and energetic."
          onChange={(e) => set('description', e.target.value)}
        />
        <span className="hint"><b>Achievable</b> and <b>Relevant:</b> how it fits your week, and why it's worth it.</span>
      </label>

      {error && <p className="error-text">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={saving || form.title.trim() === ''}>{submitLabel}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
