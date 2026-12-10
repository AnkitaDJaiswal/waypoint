import { useEffect, useState } from 'react';
import { api, type LifeArea } from '../api';

/** Add, rename, recolor, reorder and archive life areas. */
export default function LifeAreasSettings() {
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#7c3aed');
  const [error, setError] = useState<string | null>(null);

  const load = () => api.lifeAreas().then(setAreas).catch((e: Error) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  return (
    <div className="panel">
      <h2>Life areas</h2>
      <p className="muted small">Every goal belongs to one area. Archive an area you no longer use; its history stays.</p>
      <ul className="area-list">
        {areas.map((a, i) => (
          <li key={a.id} className={a.archived ? 'is-archived' : ''}>
            <input
              type="color"
              value={a.color}
              aria-label={`${a.name} colour`}
              onChange={(e) => run(() => api.updateLifeArea(a.id, { color: e.target.value }))}
            />
            <input
              defaultValue={a.name}
              aria-label="Name"
              onBlur={(e) => e.target.value.trim() !== a.name && run(() => api.updateLifeArea(a.id, { name: e.target.value }))}
            />
            <span className="row-tools">
              <button aria-label="Move up" disabled={i === 0} onClick={() => run(() => api.moveLifeArea(a.id, -1))}>↑</button>
              <button aria-label="Move down" disabled={i === areas.length - 1} onClick={() => run(() => api.moveLifeArea(a.id, 1))}>↓</button>
              <button onClick={() => run(() => api.updateLifeArea(a.id, { archived: !a.archived }))}>{a.archived ? 'Restore' : 'Archive'}</button>
              <button aria-label={`Delete ${a.name}`} onClick={() => run(() => api.deleteLifeArea(a.id))}>✕</button>
            </span>
          </li>
        ))}
      </ul>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          run(async () => {
            await api.createLifeArea(name, color);
            setName('');
          });
        }}
      >
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="New area colour" />
        <input placeholder="New life area, e.g. Learning" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">Add area</button>
      </form>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
