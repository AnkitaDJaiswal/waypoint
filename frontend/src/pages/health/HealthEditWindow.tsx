import { useEffect, useState } from 'react';
import { formatLongDate, weekdayShort, type HealthDay, type HealthLog } from '../../api';
import Glasses from './Glasses';
import { clock12, HEALTH, thousands, weekdayName } from './healthWords';

type Props = {
  day: HealthDay;
  onSave: (log: HealthLog) => void;
  onTargets: () => void;
  onClose: () => void;
};

/** Text in a number box: "" when empty, so the box shows its grey hint. */
const text = (n: number | null) => (n === null ? '' : String(n));
/** A number box's text back to a number, or null when empty. Commas are allowed ("8,230"). */
const number = (s: string) => (s.trim() === '' ? null : Number(s.replace(/,/g, '')));

/**
 * In plain words: the window that opens from ✎ Edit. One row per item: a box to type in and its target on the
 * right. Each box saves when you leave it (or press Enter), so there is no Save button to forget.
 */
export default function HealthEditWindow({ day, onSave, onTargets, onClose }: Props) {
  const { log, targets: t, met } = day;
  const [form, setForm] = useState({
    wake: log.wake ?? '', sleep: log.sleep ?? '', calories: text(log.calories), protein: text(log.protein),
    steps: text(log.steps), weight: text(log.weight),
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const commit = (next = form) => {
    const changed: HealthLog = {
      water: log.water, wake: next.wake || null, sleep: next.sleep || null, calories: number(next.calories),
      protein: number(next.protein), steps: number(next.steps), weight: number(next.weight),
    };
    if (JSON.stringify(changed) !== JSON.stringify(log)) onSave(changed);
  };
  const box = (field: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      {...props}
      value={form[field]}
      onChange={(e) => {
        const next = { ...form, [field]: e.target.value };
        setForm(next);
        // A time picker is done as soon as a time is chosen
        if (props.type === 'time') commit(next);
      }}
      onBlur={() => commit()}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
    />
  );
  const goal = (ok: boolean, words: string) => <span className={`health-goal ${ok ? 'ok' : ''}`}>{ok ? '✓ ' : ''}{words}</span>;

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog health-dialog" role="dialog" aria-modal="true" aria-label="Today's Health" onMouseDown={(e) => e.stopPropagation()}>
        <div className="health-dialog-head">
          <div>
            <h2>Today's Health</h2>
            <p className="muted small">{formatLongDate(day.day)} · saved as you go</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close" title="Close (Esc)">✕</button>
        </div>
        <div className="health-row">
          <span className="health-icon">{HEALTH.WATER.icon}</span>
          <span>{HEALTH.WATER.label}</span>
          <span className="health-water-wide">
            <Glasses count={log.water} total={Math.max(t.waterGlasses, log.water)} size={20} onChange={(water) => onSave({ ...log, water })} />
            <b>{log.water}</b> <span className="muted small">of {t.waterGlasses}</span>
          </span>
        </div>
        <label className="health-row">
          <span className="health-icon">{HEALTH.WAKE.icon}</span><span>{HEALTH.WAKE.label}</span>
          {box('wake', { type: 'time' })}
          {goal(met.wake, `Goal: by ${clock12(t.wakeBy)}`)}
        </label>
        <label className="health-row">
          <span className="health-icon">{HEALTH.SLEEP.icon}</span><span>{HEALTH.SLEEP.label} (Last Night)</span>
          {box('sleep', { type: 'time' })}
          {goal(met.sleep, `Goal: by ${clock12(t.sleepBy)}`)}
        </label>
        <label className="health-row">
          <span className="health-icon">{HEALTH.CALORIES.icon}</span><span>{HEALTH.CALORIES.label}</span>
          {box('calories', { inputMode: 'numeric', placeholder: 'kcal' })}
          {goal(false, `At most ${thousands(t.caloriesMax)} kcal`)}
        </label>
        <label className="health-row">
          <span className="health-icon">{HEALTH.PROTEIN.icon}</span><span>{HEALTH.PROTEIN.label}</span>
          {box('protein', { inputMode: 'numeric', placeholder: 'grams' })}
          {goal(met.protein, `Goal: ${t.proteinMin} g`)}
        </label>
        <label className="health-row">
          <span className="health-icon">{HEALTH.STEPS.icon}</span><span>{HEALTH.STEPS.label}</span>
          {box('steps', { inputMode: 'numeric', placeholder: 'steps' })}
          {goal(met.steps, `Goal: ${thousands(t.stepsMin)}`)}
        </label>
        <label className="health-row">
          <span className="health-icon">{HEALTH.WEIGHT.icon}</span><span>{HEALTH.WEIGHT.label} (Weekly)</span>
          {box('weight', { inputMode: 'decimal', placeholder: 'kg' })}
          <span className="health-goal">
            {day.lastWeight ? `Last: ${day.lastWeight.kg} kg on ${weekdayShort(day.lastWeight.day)}` : 'Not weighed yet'}
            {' · '}Weigh-in: {weekdayName(t.weighInDay)}
          </span>
        </label>
        <div className="actions health-actions">
          <button className="link-button" onClick={onTargets}>⚙ Change My Targets</button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
