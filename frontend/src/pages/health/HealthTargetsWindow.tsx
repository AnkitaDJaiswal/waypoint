import { useEffect, useState } from 'react';
import { api, type HealthItem, type HealthTargets } from '../../api';
import { HEALTH, HEALTH_ITEMS, WEEKDAYS, weekdayName } from './healthWords';

/**
 * In plain words: the "My Health Targets" window. The owner sets her own goals (glasses a day, wake and sleep
 * times, calories, protein, steps, weigh-in day) and picks which items show on Today. Saved targets start
 * today; past days keep the targets they had.
 */
export default function HealthTargetsWindow({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [t, setT] = useState<HealthTargets | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.healthTargets().then(setT).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const save = async () => {
    if (!t) return;
    try {
      await api.saveHealthTargets(t);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const set = (patch: Partial<HealthTargets>) => t && setT({ ...t, ...patch });
  const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
  const toggle = (item: HealthItem, show: boolean) =>
    t && set({ hidden: show ? t.hidden.filter((h) => h !== item) : [...t.hidden, item] });

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog health-dialog" role="dialog" aria-modal="true" aria-label="My Health Targets" onMouseDown={(e) => e.stopPropagation()}>
        <div className="health-dialog-head">
          <div>
            <h2>My Health Targets</h2>
            <p className="muted small">Used from today on. Past days keep the targets they had.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close" title="Close (Esc)">✕</button>
        </div>
        {!t ? <p className="muted">{error ?? 'Loading…'}</p> : (
          <>
            <label className="health-row">
              <span className="health-icon">{HEALTH.WATER.icon}</span><span>Water Glasses a Day</span>
              <input inputMode="numeric" value={t.waterGlasses} onChange={(e) => set({ waterGlasses: num(e.target.value) })} />
              <select value={t.glassMl} onChange={(e) => set({ glassMl: Number(e.target.value) })} aria-label="Glass size" title="Glass size">
                {[150, 200, 250, 300, 350, 500].map((ml) => <option key={ml} value={ml}>{ml} ml glass</option>)}
              </select>
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.WAKE.icon}</span><span>Wake Up By</span>
              <input type="time" value={t.wakeBy} onChange={(e) => set({ wakeBy: e.target.value })} />
              <span />
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.SLEEP.icon}</span><span>Sleep By</span>
              <input type="time" value={t.sleepBy} onChange={(e) => set({ sleepBy: e.target.value })} />
              <span />
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.CALORIES.icon}</span><span>{HEALTH.CALORIES.label}</span>
              <input inputMode="numeric" value={t.caloriesMax} onChange={(e) => set({ caloriesMax: num(e.target.value) })} />
              <span className="health-goal">kcal a day, at most</span>
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.PROTEIN.icon}</span><span>{HEALTH.PROTEIN.label}</span>
              <input inputMode="numeric" value={t.proteinMin} onChange={(e) => set({ proteinMin: num(e.target.value) })} />
              <span className="health-goal">grams a day, at least</span>
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.STEPS.icon}</span><span>{HEALTH.STEPS.label}</span>
              <input inputMode="numeric" value={t.stepsMin} onChange={(e) => set({ stepsMin: num(e.target.value) })} />
              <span className="health-goal">steps a day, at least</span>
            </label>
            <label className="health-row">
              <span className="health-icon">{HEALTH.WEIGHT.icon}</span><span>Weigh-In Day · Goal Weight</span>
              <select value={t.weighInDay} onChange={(e) => set({ weighInDay: e.target.value as HealthTargets['weighInDay'] })}>
                {WEEKDAYS.map((d) => <option key={d} value={d}>{weekdayName(d)}</option>)}
              </select>
              <input inputMode="decimal" placeholder="Goal kg (optional)" value={t.goalWeight ?? ''}
                onChange={(e) => set({ goalWeight: e.target.value.trim() === '' ? null : Number(e.target.value) || null })} />
            </label>
            <div className="health-row health-show">
              <span className="health-icon">👁</span><span>Show on Today</span>
              <span className="health-checks">
                {HEALTH_ITEMS.map((item) => (
                  <label key={item}>
                    <input type="checkbox" checked={!t.hidden.includes(item)} onChange={(e) => toggle(item, e.target.checked)} />
                    {HEALTH[item].label}
                  </label>
                ))}
              </span>
            </div>
            {error && <p className="error-text small">{error}</p>}
            <div className="actions health-actions">
              <span className="muted small">Also in Settings → Health Targets.</span>
              <span className="actions" style={{ marginTop: 0 }}>
                <button onClick={onClose}>Cancel</button>
                <button className="primary" onClick={save}>Save Targets</button>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
