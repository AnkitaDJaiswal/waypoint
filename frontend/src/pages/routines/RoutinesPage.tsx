import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addMonths, api, formatMonthLong, routinesApi, todayIso, weekdayShort, type LifeArea, type RoutineMonth } from '../../api';

export default function RoutinesPage() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? todayIso().slice(0, 7);
  const [view, setView] = useState<RoutineMonth | null>(null);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [name, setName] = useState('');
  const [areaId, setAreaId] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => routinesApi.month(month).then(setView).catch((e: Error) => setError(e.message)), [month]);
  useEffect(() => {
    load();
    api.lifeAreas().then(setAreas).catch(() => undefined);
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      const result = await action();
      if (result && typeof result === 'object' && 'routines' in result) setView(result as RoutineMonth);
      else await load();
    } catch (e) {
      setError((e as Error).message);
      await load();
    }
  };

  if (!view) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const color = (id: number | null) => areas.find((a) => a.id === id)?.color ?? 'var(--line)';
  const toggle = (routineId: number, day: string, done: boolean) => {
    // Update the grid at once, then save
    setView((v) =>
      v && {
        ...v,
        routines: v.routines.map((r) =>
          r.id === routineId ? { ...r, checks: done ? [...r.checks, day] : r.checks.filter((d) => d !== day) } : r,
        ),
      },
    );
    run(() => routinesApi.check(routineId, day, done));
  };

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>Routines</h1>
          <p className="muted">
            {formatMonthLong(month)}
            {view.rate !== null && ` · ${view.rate}% done so far (${view.done} of ${view.possible})`}
            {view.carriedFrom && ` · carried over from ${formatMonthLong(view.carriedFrom)}`}
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Month">
          <button onClick={() => setParams({ month: addMonths(month, -1) })} aria-label="Previous month">‹</button>
          {month !== todayIso().slice(0, 7) && <button onClick={() => setParams({})}>This month</button>}
          <button onClick={() => setParams({ month: addMonths(month, 1) })} aria-label="Next month">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      <div className="panel routine-panel">
        {view.routines.length === 0 ? (
          <p className="empty">No routines for this month yet. Add the habits you want to keep, like "Meditate 10 minutes" or "Walk 8,000 steps".</p>
        ) : (
          <div className="routine-scroll">
            <table className="routine-grid">
              <thead>
                <tr>
                  <th className="name-col">Routine</th>
                  {view.days.map((d) => (
                    <th key={d} className={`${d === view.today ? 'is-today' : ''} ${['Sat', 'Sun'].includes(weekdayShort(d)) ? 'weekend' : ''}`}>
                      <span>{weekdayShort(d).slice(0, 1)}</span>
                      {Number(d.slice(8))}
                    </th>
                  ))}
                  <th className="rate-col">Done</th>
                </tr>
              </thead>
              <tbody>
                {view.routines.map((r, i) => (
                  <tr key={r.id}>
                    <th className="name-col">
                      <span className="area-bar" style={{ background: color(r.lifeAreaId) }} aria-hidden />
                      {editing === r.id ? (
                        <RoutineEditor
                          name={r.name}
                          lifeAreaId={r.lifeAreaId}
                          areas={areas}
                          onCancel={() => setEditing(null)}
                          onSave={(n, a) => run(async () => { await routinesApi.update(r.id, n, a); setEditing(null); })}
                        />
                      ) : (
                        <>
                          <span className="routine-name">{r.name}</span>
                          <span className="row-tools">
                            <button aria-label="Move up" disabled={i === 0} onClick={() => run(() => routinesApi.move(month, r.id, -1))}>↑</button>
                            <button aria-label="Move down" disabled={i === view.routines.length - 1} onClick={() => run(() => routinesApi.move(month, r.id, 1))}>↓</button>
                            <button aria-label={`Edit ${r.name}`} onClick={() => setEditing(r.id)}>✎</button>
                            <button aria-label={`Remove ${r.name} from this month`} onClick={() => run(() => routinesApi.remove(month, r.id))}>✕</button>
                          </span>
                        </>
                      )}
                    </th>
                    {view.days.map((d) => {
                      const future = d > view.today;
                      const before = d < r.addedOn;
                      const checked = r.checks.includes(d);
                      return (
                        <td key={d} className={`${d === view.today ? 'is-today' : ''} ${future || before ? 'inactive' : ''}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={future}
                            aria-label={`${r.name} on ${d}`}
                            onChange={(e) => toggle(r.id, d, e.target.checked)}
                          />
                        </td>
                      );
                    })}
                    <td className="rate-col">{r.rate === null ? '' : `${r.rate}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            run(async () => {
              const v = await routinesApi.add(month, name, areaId ? Number(areaId) : null);
              setName('');
              return v;
            });
          }}
        >
          <input placeholder="Add a routine for this month" value={name} onChange={(e) => setName(e.target.value)} />
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Life area">
            <option value="">No area</option>
            {areas.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button type="submit">Add</button>
        </form>
        <p className="muted small">
          Next month starts with this list automatically. Changes here only affect {formatMonthLong(month)}; past ticks are always kept.
        </p>
      </div>
    </section>
  );
}

function RoutineEditor({ name, lifeAreaId, areas, onSave, onCancel }: {
  name: string; lifeAreaId: number | null; areas: LifeArea[]; onSave: (name: string, areaId: number | null) => void; onCancel: () => void;
}) {
  const [n, setN] = useState(name);
  const [a, setA] = useState(lifeAreaId ? String(lifeAreaId) : '');
  return (
    <form className="routine-editor" onSubmit={(e) => { e.preventDefault(); if (n.trim()) onSave(n, a ? Number(a) : null); }}>
      <input value={n} onChange={(e) => setN(e.target.value)} autoFocus aria-label="Routine name" />
      <select value={a} onChange={(e) => setA(e.target.value)} aria-label="Life area">
        <option value="">No area</option>
        {areas.map((x) => <Fragment key={x.id}><option value={x.id}>{x.name}</option></Fragment>)}
      </select>
      <button type="submit">Save</button>
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}
