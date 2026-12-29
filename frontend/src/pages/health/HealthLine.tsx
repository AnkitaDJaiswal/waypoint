import { useCallback, useEffect, useState } from 'react';
import { api, formatDate, todayIso, weekdayShort, type HealthDay, type HealthLog } from '../../api';
import FoldCard from '../../components/FoldCard';
import Glasses from './Glasses';
import HealthEditWindow from './HealthEditWindow';
import HealthTargetsWindow from './HealthTargetsWindow';
import { clock12, HEALTH, thousands, weekdayName } from './healthWords';

export const healthTitle = (date: string) => (date === todayIso() ? "Today's Health" : 'Health');

/**
 * In plain words: the slim "Today's Health" line on the Today page. Small chips show the day's numbers; the water
 * glasses can be clicked right there; ✎ Edit opens a window to type the rest. A chip turns green when its goal is
 * met (the server decides, so every screen agrees). Hover any chip to see what it is.
 */
export default function HealthLine({ date }: { date: string }) {
  const [day, setDay] = useState<HealthDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [window, setWindow] = useState<'edit' | 'targets' | null>(null);

  const load = useCallback(() => api.healthDay(date).then(setDay).catch((e: Error) => setError(e.message)), [date]);
  useEffect(() => { load(); }, [load]);

  const save = async (log: HealthLog) => {
    setError(null);
    try {
      setDay(await api.saveHealthDay(date, log));
    } catch (e) {
      setError((e as Error).message);
      load();
    }
  };

  if (!day) return error ? <div className="card error">{error}</div> : null;
  const { log, targets: t, met } = day;
  const shows = (item: keyof typeof HEALTH) => !t.hidden.includes(item);

  const chip = (key: string, ok: boolean, tip: string, empty: boolean, body: React.ReactNode) => (
    <span key={key} className={`health-chip ${ok ? 'ok' : ''} ${empty ? 'empty' : ''}`} data-tip={tip} tabIndex={0}>
      {body}
    </span>
  );
  const tick = (ok: boolean) => (ok ? ' ✓' : '');

  const weight = () => {
    const prompt = day.weighInDay && log.weight === null ? ' · Today is your weigh-in day: click ✎ Edit to add it' : '';
    const goal = t.goalWeight !== null ? ` · Goal ${t.goalWeight} kg` : '';
    if (log.weight !== null) return chip('weight', false, `${HEALTH.WEIGHT.label}: ${log.weight} kg on this day${goal}`, false,
      <>{HEALTH.WEIGHT.icon} <b>{log.weight}</b> kg</>);
    if (day.lastWeight) return chip('weight', false,
      `${HEALTH.WEIGHT.label}: last ${day.lastWeight.kg} kg on ${formatDate(day.lastWeight.day)} · Weigh-in day ${weekdayName(t.weighInDay)}${goal}${prompt}`,
      false, <>{HEALTH.WEIGHT.icon} <b>{day.lastWeight.kg}</b> kg · {weekdayShort(day.lastWeight.day)}</>);
    return chip('weight', false, `${HEALTH.WEIGHT.label}: not logged yet · Weigh-in day ${weekdayName(t.weighInDay)}${prompt}`, true,
      <>{HEALTH.WEIGHT.icon} -- kg</>);
  };

  return (
    <FoldCard id="health" title={healthTitle(date)} ownTitle count={shows('WATER') && `${HEALTH.WATER.icon} ${log.water}/${t.waterGlasses}`}
      className={`health-line ${day.weighInDay && log.weight === null ? 'weigh-in' : ''}`}>
      <b className="health-title">{healthTitle(date)}</b>
      <div className="health-chips">
        {shows('WATER') && (
          <span className={`health-chip water ${met.water ? 'ok' : ''}`}
            data-tip={`${HEALTH.WATER.label}: ${log.water} of ${t.waterGlasses} glasses (${(log.water * t.glassMl) / 1000} L)`}>
            {HEALTH.WATER.icon}
            <Glasses count={log.water} total={Math.max(t.waterGlasses, log.water)} onChange={(water) => save({ ...log, water })} />
            <span><b>{log.water}</b>/{t.waterGlasses}</span>
          </span>
        )}
        {shows('WAKE') && chip('wake', met.wake, log.wake ? `${HEALTH.WAKE.label}: ${clock12(log.wake)} · Goal: by ${clock12(t.wakeBy)}` : `${HEALTH.WAKE.label}: not logged yet`,
          !log.wake, <>{HEALTH.WAKE.icon} <b>{log.wake?.replace(/^0/, '') ?? '--:--'}</b>{tick(met.wake)}</>)}
        {shows('SLEEP') && chip('sleep', met.sleep, log.sleep ? `${HEALTH.SLEEP.label} (Last Night): ${clock12(log.sleep)} · Goal: by ${clock12(t.sleepBy)}` : `${HEALTH.SLEEP.label}: not logged yet`,
          !log.sleep, <>{HEALTH.SLEEP.icon} <b>{log.sleep ?? '--:--'}</b>{tick(met.sleep)}</>)}
        {shows('CALORIES') && chip('calories', false, log.calories !== null ? `${HEALTH.CALORIES.label}: ${thousands(log.calories)} of ${thousands(t.caloriesMax)} kcal (at most)` : `${HEALTH.CALORIES.label}: not logged yet`,
          log.calories === null, <>{HEALTH.CALORIES.icon} <b>{log.calories !== null ? thousands(log.calories) : '--'}</b> kcal</>)}
        {shows('PROTEIN') && chip('protein', met.protein, log.protein !== null ? `${HEALTH.PROTEIN.label}: ${log.protein} of ${t.proteinMin} g` : `${HEALTH.PROTEIN.label}: not logged yet`,
          log.protein === null, <>{HEALTH.PROTEIN.icon} <b>{log.protein ?? '--'}</b> g{tick(met.protein)}</>)}
        {shows('STEPS') && chip('steps', met.steps, log.steps !== null ? `${HEALTH.STEPS.label}: ${thousands(log.steps)} · Goal: ${thousands(t.stepsMin)}${met.steps ? ' (met ✓)' : ''}` : `${HEALTH.STEPS.label}: not logged yet`,
          log.steps === null, <>{HEALTH.STEPS.icon} <b>{log.steps !== null ? thousands(log.steps) : '--'}</b>{tick(met.steps)}</>)}
        {shows('WEIGHT') && weight()}
        <button className="health-edit" onClick={() => setWindow('edit')} title="Type or fix this day's health numbers">✎ Edit</button>
      </div>
      {error && <p className="error-text small">{error}</p>}
      {window === 'edit' && (
        <HealthEditWindow day={day} onSave={save} onTargets={() => setWindow('targets')} onClose={() => setWindow(null)} />
      )}
      {window === 'targets' && (
        <HealthTargetsWindow onClose={() => setWindow(null)} onSaved={() => { setWindow(null); load(); }} />
      )}
    </FoldCard>
  );
}
