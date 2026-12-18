import { useEffect, useState, type ReactNode } from 'react';
import {
  myHealthApi, todayIso, type BodyCheckin, type ComingUp, type ComingUpKind, type HabitChoice, type HabitPeriod, type Repeat,
} from '../../../api';
import { toast } from '../../../components/Toast';
import { confetti } from './fx';

/**
 * In plain words: the small windows of My Health: the monthly check-in, a test result, a Coming Up item, and
 * "Choose Habits". Each one saves through the server and then tells the page to reload.
 */

function Window({ title, hint, onClose, children }: { title: string; hint?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog mh-dialog" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="health-dialog-head">
          <div>
            <h2>{title}</h2>
            {hint && <p className="muted small">{hint}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close" title="Close (Esc)">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const num = (s: string) => (s.trim() === '' ? null : Number(s));

/** The monthly body check-in: weight and four tape measurements, all optional. */
export function CheckinWindow({ day, last, onClose, onSaved }: {
  day: string; last: BodyCheckin | null; onClose: () => void; onSaved: () => Promise<unknown>;
}) {
  const [date, setDate] = useState(day);
  const [f, setF] = useState({ weightKg: '', waistCm: '', hipsCm: '', armsCm: '', thighsCm: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const field = (key: keyof typeof f, label: string, unit: string, lastValue: number | null | undefined) => (
    <label className="mh-field">
      <span>{label}</span>
      <input inputMode="decimal" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} aria-label={label} />
      <span className="muted small">{unit}{lastValue != null && ` · last ${lastValue}`}</span>
    </label>
  );
  const save = async () => {
    try {
      await myHealthApi.saveCheckin(date, {
        weightKg: num(f.weightKg), waistCm: num(f.waistCm), hipsCm: num(f.hipsCm), armsCm: num(f.armsCm),
        thighsCm: num(f.thighsCm), note: f.note || null,
      });
      confetti();
      toast('✓ Check-in saved. Your cards and goals are updated.');
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Window title="Monthly Check-In" hint="Weigh and measure on the 1st, in the morning. Skip anything you didn't measure." onClose={onClose}>
      <label className="mh-field">
        <span>Day</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Check-in day" />
      </label>
      {field('weightKg', 'Weight', 'kg', last?.weightKg)}
      {field('waistCm', 'Waist', 'cm', last?.waistCm)}
      {field('hipsCm', 'Hips', 'cm', last?.hipsCm)}
      {field('armsCm', 'Arms', 'cm', last?.armsCm)}
      {field('thighsCm', 'Thighs', 'cm', last?.thighsCm)}
      <label className="mh-field">
        <span>Note</span>
        <input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional" aria-label="Note" />
      </label>
      {error && <p className="error-text">{error}</p>}
      <div className="actions"><button className="primary" onClick={save}>Save Check-In</button><button onClick={onClose}>Cancel</button></div>
    </Window>
  );
}

/** A test result from a lab or a check-up. */
export function TestWindow({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [f, setF] = useState({ day: todayIso(), name: '', value: '', unit: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    try {
      if (num(f.value) === null) throw new Error('Type the result as a number');
      await myHealthApi.addTest({ day: f.day, name: f.name, value: Number(f.value), unit: f.unit || null, note: f.note || null });
      toast('✓ Test result added');
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Window title="Add Test Result" hint="For example Vitamin D 32 ng/mL." onClose={onClose}>
      <label className="mh-field"><span>Day</span><input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} aria-label="Day" /></label>
      <label className="mh-field"><span>Test</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Vitamin D" aria-label="Test name" autoFocus /></label>
      <label className="mh-field"><span>Result</span><input inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} aria-label="Result" />
        <input className="mh-unit" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="unit" aria-label="Unit" /></label>
      <label className="mh-field"><span>Note</span><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional" aria-label="Note" /></label>
      {error && <p className="error-text">{error}</p>}
      <div className="actions"><button className="primary" onClick={save}>Add Result</button><button onClick={onClose}>Cancel</button></div>
    </Window>
  );
}

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'NONE', label: 'Once' },
  { value: 'DAYS', label: 'Every N days' },
  { value: 'MONTH_DAY', label: 'A day of every month' },
  { value: 'MONTH_END', label: 'Last day of every month' },
  { value: 'YEARS', label: 'Every N years' },
];

/** Add or change a Coming Up item: a title, its next date and how it repeats. */
export function ItemWindow({ item, onClose, onSaved }: { item: ComingUp | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [f, setF] = useState({
    title: item?.title ?? '', dueDay: item?.dueDay ?? todayIso(), repeat: item?.repeat ?? ('NONE' as Repeat),
    repeatN: String(item?.repeatN ?? 30), kind: item?.kind ?? ('OTHER' as ComingUpKind),
  });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    try {
      const input = { ...f, repeatN: Number(f.repeatN) || 1 };
      if (item) await myHealthApi.updateItem(item.id, input);
      else await myHealthApi.addItem(input);
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = async () => {
    if (!item) return;
    await myHealthApi.deleteItem(item.id);
    toast(`"${item.title}" removed`);
    await onSaved();
    onClose();
  };
  const needsN = f.repeat === 'DAYS' || f.repeat === 'MONTH_DAY' || f.repeat === 'YEARS';
  return (
    <Window title={item ? 'Change Item' : 'Add to Coming Up'} hint="Things that come back: a check-up, a salon visit every 30 days…" onClose={onClose}>
      <label className="mh-field"><span>What</span><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Salon visit" aria-label="Title" autoFocus /></label>
      <label className="mh-field"><span>Next date</span><input type="date" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value })} aria-label="Next date" /></label>
      <label className="mh-field"><span>Repeats</span>
        <select value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value as Repeat })} aria-label="Repeats">
          {REPEATS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        {needsN && <input className="mh-unit" inputMode="numeric" value={f.repeatN} onChange={(e) => setF({ ...f, repeatN: e.target.value })}
          aria-label={f.repeat === 'MONTH_DAY' ? 'Day of the month' : 'Every how many'} title={f.repeat === 'MONTH_DAY' ? 'Day of the month (1–28)' : 'How many'} />}
      </label>
      <label className="mh-field"><span>Done opens</span>
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ComingUpKind })} aria-label="Done opens">
          <option value="OTHER">Nothing, just tick it</option>
          <option value="CHECKIN">The monthly check-in</option>
          <option value="TEST">Add a test result</option>
          <option value="REVIEW">The monthly review</option>
        </select>
      </label>
      {error && <p className="error-text">{error}</p>}
      <div className="actions">
        <button className="primary" onClick={save}>{item ? 'Save' : 'Add'}</button>
        <button onClick={onClose}>Cancel</button>
        {item && <button className="danger" onClick={remove} title="Remove this item">Remove</button>}
      </div>
    </Window>
  );
}

/** Choose which routines are health habits, and how often each should be done. */
export function HabitsWindow({ month, onClose, onSaved }: { month: string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [list, setList] = useState<HabitChoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    myHealthApi.habitChoices(month).then(setList).catch((e: Error) => setError(e.message));
  }, [month]);
  const change = async (c: HabitChoice, patch: Partial<HabitChoice>) => {
    const next = { ...c, ...patch };
    if (next.per !== 'DAY' && next.times < 1) next.times = 1;
    setList((l) => l?.map((x) => (x.routineId === c.routineId ? next : x)) ?? null);
    try {
      await myHealthApi.saveHabit(c.routineId, next.onHealth, next.per, next.times);
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Window title="Choose Habits" hint="Tick the routines that are health habits. Ticks still happen on Today and Daily Routines." onClose={onClose}>
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? (
        <p className="muted">No routines this month yet. Add some on the Daily Routines page first.</p>
      ) : (
        <div className="mh-choices">
          {list.map((c) => (
            <div key={c.routineId} className={`mh-choice ${c.onHealth ? 'on' : ''}`}>
              <label className="inline-check">
                <input type="checkbox" checked={c.onHealth} onChange={(e) => change(c, { onHealth: e.target.checked })} />
                <span>{c.name}</span>
              </label>
              {c.onHealth && (
                <span className="mh-often">
                  {c.per !== 'DAY' && (
                    <input type="number" min={1} max={c.per === 'WEEK' ? 7 : 31} value={c.times} aria-label={`Times for ${c.name}`}
                      onChange={(e) => change(c, { times: Number(e.target.value) })} />
                  )}
                  <select value={c.per} aria-label={`How often for ${c.name}`}
                    onChange={(e) => change(c, { per: e.target.value as HabitPeriod, times: e.target.value === 'WEEK' ? 3 : 1 })}>
                    <option value="DAY">Daily</option>
                    <option value="WEEK">{c.per === 'WEEK' ? 'times a week' : 'A few times a week'}</option>
                    <option value="MONTH">{c.per === 'MONTH' ? 'times a month' : 'A few times a month'}</option>
                  </select>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
      <div className="actions"><button className="primary" onClick={onClose}>Done</button></div>
    </Window>
  );
}

