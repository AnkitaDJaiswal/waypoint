import { useState } from 'react';
import type { GoalInput, LifeArea } from '../../api';

type Props = {
  areas: LifeArea[];
  initial: GoalInput;
  submitLabel: string;
  onSubmit: (input: GoalInput) => Promise<void>;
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
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: string, value: string | number) => setForm((f) => ({ ...f, [key]: value }));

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
      });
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
