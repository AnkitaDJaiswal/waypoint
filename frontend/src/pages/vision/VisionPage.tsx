import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { aiApi, api, visionApi, type GoalSummary, type LifeArea, type TileInput, type TileSize, type VisionBoard, type VisionDesign, type VisionTile } from '../../api';
import AiButton from '../../components/AiButton';
import { toast } from '../../components/Toast';
import { useAiReady } from '../../hooks/useAi';

export const SIZE_LABEL: Record<TileSize, string> = { S: 'Small', M: 'Wide', L: 'Large', T: 'Tall' };

const toInput = (t: VisionTile): TileInput => ({
  goalId: t.goalId, title: t.title, affirmation: t.affirmation, imageIdea: t.imageIdea, color: t.color, size: t.size,
});

export default function VisionPage() {
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year')) || new Date().getFullYear();
  const [board, setBoard] = useState<VisionBoard | null>(null);
  const [goals, setGoals] = useState<GoalSummary[]>([]);
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<VisionTile | 'new' | null>(null);
  const [design, setDesign] = useState<VisionDesign | null>(null);
  const [themeEdit, setThemeEdit] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<{ id: number; after: boolean } | null>(null);
  const [fileOver, setFileOver] = useState<number | null>(null);
  const [presenting, setPresenting] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<number | null>(null);
  const dropRef = useRef<{ id: number; after: boolean } | null>(null);
  const aiReady = useAiReady();

  const load = useCallback(() => {
    Promise.all([visionApi.board(year), api.goals(year), api.lifeAreas()])
      .then(([b, g, a]) => { setBoard(b); setGoals(g); setAreas(a); })
      .catch((e: Error) => setError(e.message));
  }, [year]);
  useEffect(load, [load]);

  useEffect(() => {
    const change = () => setPresenting(document.fullscreenElement === boardRef.current);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    load();
  };

  if (!board) return <section>{error ? <div className="card error">{error}</div> : <p className="muted">Loading…</p>}</section>;

  const goalById = new Map(goals.map((g) => [g.id, g]));
  const areaById = new Map(areas.map((a) => [a.id, a]));
  const tiles = board.tiles.filter((t) => !hidden.has(t.id));
  const onBoard = new Set(board.tiles.map((t) => t.goalId).filter((id): id is number => id !== null));
  const missing = goals.filter((g) => g.status !== 'ABANDONED' && !onBoard.has(g.id));
  const areaOf = (t: VisionTile) => {
    const g = t.goalId ? goalById.get(t.goalId) : undefined;
    return g ? areaById.get(g.lifeAreaId) : undefined;
  };
  const colorOf = (t: VisionTile) => t.color ?? areaOf(t)?.color ?? '#6366f1';

  // --- delete with undo ---
  const remove = (t: VisionTile) => {
    setHidden((h) => new Set(h).add(t.id));
    let undone = false;
    const timer = window.setTimeout(() => {
      if (!undone) run(() => visionApi.deleteTile(t.id));
    }, 6000);
    toast(`Removed “${t.title}” from the board`, {
      ms: 6000,
      undo: () => {
        undone = true;
        clearTimeout(timer);
        setHidden((h) => { const n = new Set(h); n.delete(t.id); return n; });
      },
    });
  };

  const upload = (t: VisionTile, file: File | undefined) => {
    if (!file) return;
    run(() => visionApi.setImage(t.id, file));
  };

  // --- drag to arrange ---
  const finishDrag = () => {
    const id = dragRef.current;
    const at = dropRef.current;
    dragRef.current = null;
    dropRef.current = null;
    setDragId(null);
    setDropAt(null);
    if (id === null || !at || at.id === id) return;
    const ids = tiles.map((t) => t.id).filter((x) => x !== id);
    const i = ids.indexOf(at.id);
    ids.splice(at.after ? i + 1 : i, 0, id);
    const byId = new Map(board.tiles.map((t) => [t.id, t]));
    setBoard({ ...board, tiles: [...ids.map((x) => byId.get(x)!), ...board.tiles.filter((t) => hidden.has(t.id))] });
    run(() => visionApi.order(year, ids));
  };

  const arrangeByArea = () => {
    const rank = (t: VisionTile) => {
      const a = areaOf(t);
      return a ? areas.indexOf(a) : areas.length;
    };
    const ids = [...tiles].sort((a, b) => rank(a) - rank(b) || a.position - b.position).map((t) => t.id);
    run(() => visionApi.order(year, ids));
  };

  const useDesign = async (d: VisionDesign, picked: Set<number>, theme: boolean) => {
    await run(async () => {
      if (theme && d.theme) await visionApi.setTheme(year, d.theme);
      for (const idea of d.tiles.filter((x) => picked.has(x.goalId))) {
        const existing = board.tiles.find((t) => t.goalId === idea.goalId);
        if (existing) {
          await visionApi.updateTile(existing.id, {
            ...toInput(existing),
            affirmation: idea.affirmation ?? existing.affirmation,
            imageIdea: idea.imageIdea ?? existing.imageIdea,
          });
        } else {
          await visionApi.addTile(year, { goalId: idea.goalId, title: idea.title, affirmation: idea.affirmation, imageIdea: idea.imageIdea, color: null, size: 'M' });
        }
      }
    });
    setDesign(null);
    toast('Added the suggestions to your board. Drag tiles to arrange them, and add your own pictures.');
  };

  const saveTheme = () => {
    if (themeEdit === null) return;
    const value = themeEdit;
    setThemeEdit(null);
    if (value.trim() !== (board.theme ?? '')) run(() => visionApi.setTheme(year, value));
  };

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>Vision board</h1>
          <p className="muted">
            {tiles.length === 0 ? `Your board for ${year}` : `${tiles.length} tiles for ${year}`} · <Link to={`/goals?year=${year}`}>{year} goals</Link>
          </p>
        </div>
        <div className="year-switch" role="group" aria-label="Year">
          <button onClick={() => setParams({ year: String(year - 1) })} aria-label="Previous year">‹</button>
          <strong>{year}</strong>
          <button onClick={() => setParams({ year: String(year + 1) })} aria-label="Next year">›</button>
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      <div className="vision-tools">
        {missing.length > 0 && (
          <button onClick={() => run(() => visionApi.fromGoals(year))}>
            + Add {missing.length === 1 ? 'a tile for 1 goal' : `tiles for ${missing.length} goals`}
          </button>
        )}
        <button onClick={() => setEditing('new')}>+ Add your own tile</button>
        {aiReady && goals.length > 0 && !design && (
          <AiButton label="Design with local AI" busyLabel="Reading your goals…" onClick={async () => setDesign(await aiApi.vision(year))} />
        )}
        {tiles.length > 1 && <button onClick={arrangeByArea}>Group by life area</button>}
        {tiles.length > 0 && <button onClick={() => boardRef.current?.requestFullscreen?.()}>⛶ Full screen</button>}
      </div>

      {design && <DesignReview design={design} areas={areaById} board={board} onUse={useDesign} onClose={() => setDesign(null)} />}

      <div ref={boardRef} className={`vision-board ${presenting ? 'presenting' : ''}`}>
        <div className="vision-theme">
          <span className="vision-year">{year}</span>
          {themeEdit !== null ? (
            <input
              autoFocus
              className="theme-input"
              value={themeEdit}
              maxLength={160}
              placeholder="A few words for your year"
              onChange={(e) => setThemeEdit(e.target.value)}
              onBlur={saveTheme}
              onKeyDown={(e) => { if (e.key === 'Enter') saveTheme(); if (e.key === 'Escape') setThemeEdit(null); }}
              aria-label="Theme for the year"
            />
          ) : board.theme ? (
            <h2 className="theme-text" onDoubleClick={() => setThemeEdit(board.theme ?? '')} title="Double-click to edit">{board.theme}</h2>
          ) : (
            !presenting && <button className="link-button" onClick={() => setThemeEdit('')}>+ Add a theme for your year</button>
          )}
        </div>

        {tiles.length === 0 ? (
          <div className="vision-empty">
            <h2>Build your {year} board</h2>
            <ol>
              <li>{goals.length > 0 ? <>Add a tile for each of your {goals.length} goals with the button above.</> : <>Set your <Link to={`/goals?year=${year}`}>goals for {year}</Link> first, then come back.</>}</li>
              <li>{aiReady ? 'Let the local AI suggest a theme, an affirmation and a picture idea for each goal.' : 'Write a short affirmation for each tile, as if it is already true.'}</li>
              <li>Drop in your own pictures. They stay on this computer, in your Waypoint data folder.</li>
            </ol>
          </div>
        ) : (
          <div className="vision-grid">
            {tiles.map((t) => {
              const goal = t.goalId ? goalById.get(t.goalId) : undefined;
              const area = areaOf(t);
              const color = colorOf(t);
              const marker = dropAt?.id === t.id && dragId !== t.id ? (dropAt.after ? 'drop-right' : 'drop-left') : '';
              return (
                <article
                  key={t.id}
                  className={`vision-tile size-${t.size} ${t.image ? 'has-image' : ''} ${marker} ${fileOver === t.id ? 'file-over' : ''} ${dragId === t.id ? 'dragging' : ''}`}
                  style={{ '--tile': color, backgroundImage: t.image ? `url(${visionApi.imageUrl(t.image)})` : undefined } as React.CSSProperties}
                  draggable={!presenting}
                  onDragStart={(e) => { dragRef.current = t.id; setDragId(t.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/vision-tile', String(t.id)); }}
                  onDragEnd={() => { dragRef.current = null; dropRef.current = null; setDragId(null); setDropAt(null); }}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes('Files')) {
                      e.preventDefault();
                      if (fileOver !== t.id) setFileOver(t.id);
                      return;
                    }
                    if (dragRef.current === null) return;
                    e.preventDefault();
                    const r = e.currentTarget.getBoundingClientRect();
                    const at = { id: t.id, after: e.clientX > r.left + r.width / 2 };
                    if (dropRef.current?.id !== at.id || dropRef.current.after !== at.after) { dropRef.current = at; setDropAt(at); }
                  }}
                  onDragLeave={() => fileOver === t.id && setFileOver(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files.length > 0) {
                      setFileOver(null);
                      upload(t, e.dataTransfer.files[0]);
                      return;
                    }
                    finishDrag();
                  }}
                  onDoubleClick={() => !presenting && setEditing(t)}
                >
                  <div className="tile-shade">
                    {area && <span className="tile-area">{area.name}</span>}
                    <h3 className="tile-title">{t.title}</h3>
                    {t.affirmation && <p className="tile-affirmation">{t.affirmation}</p>}
                    {!t.image && t.imageIdea && !presenting && <p className="tile-idea">Picture idea: {t.imageIdea}</p>}
                    {goal && goal.percent !== null && (
                      <Link to={`/goals/${goal.id}`} className="tile-progress" title={`${goal.percent}% of the goal`} onClick={(e) => presenting && e.preventDefault()}>
                        <span className="tile-bar"><span style={{ width: `${goal.percent}%` }} /></span>
                        <span>{goal.status === 'DONE' ? 'Done ✓' : `${goal.percent}%`}</span>
                      </Link>
                    )}
                  </div>
                  {!presenting && (
                    <div className="tile-tools">
                      <button title="Edit" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}>✎</button>
                      <label className="tile-upload" title={t.image ? 'Change picture' : 'Add a picture'}>
                        🖼
                        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" aria-label={`Picture for ${t.title}`}
                          onChange={(e) => { upload(t, e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                      <button title="Remove from board" aria-label={`Remove ${t.title}`} onClick={() => remove(t)}>🗑</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {presenting && <button className="exit-present" onClick={() => document.exitFullscreen()}>Close</button>}
      </div>

      {tiles.length > 0 && (
        <p className="muted small">
          Drag tiles to arrange them. Drop a picture from Finder onto a tile, or use 🖼. Double-click a tile to edit it. Pictures are copied into your Waypoint data folder and included in backups.
        </p>
      )}

      {editing && (
        <TileDialog
          tile={editing === 'new' ? null : editing}
          goals={goals}
          areas={areaById}
          onClose={() => setEditing(null)}
          onSave={async (input, file, dropImage) => {
            await run(async () => {
              const saved = editing === 'new' ? await visionApi.addTile(year, input) : await visionApi.updateTile(editing.id, input);
              if (dropImage && saved.image) await visionApi.removeImage(saved.id);
              if (file) await visionApi.setImage(saved.id, file);
            });
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function DesignReview({ design, areas, board, onUse, onClose }: {
  design: VisionDesign;
  areas: Map<number, LifeArea>;
  board: VisionBoard;
  onUse: (d: VisionDesign, picked: Set<number>, theme: boolean) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Set<number>>(new Set(design.tiles.map((t) => t.goalId)));
  const [theme, setTheme] = useState(!!design.theme);
  const toggle = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div className="ai-box vision-design">
      <span className="ai-label">Local AI suggests · untick anything you don't want</span>
      {design.theme && (
        <label className="inline-check">
          <input type="checkbox" checked={theme} onChange={() => setTheme(!theme)} />
          Theme for the year: <b>{design.theme}</b>
        </label>
      )}
      <ul className="design-list">
        {design.tiles.map((t) => {
          const onBoard = board.tiles.some((x) => x.goalId === t.goalId);
          return (
            <li key={t.goalId}>
              <label className="inline-check">
                <input type="checkbox" checked={picked.has(t.goalId)} onChange={() => toggle(t.goalId)} />
                <span className="dot" style={{ background: areas.get(t.lifeAreaId)?.color }} />
                <span>
                  <b>{t.title}</b>{onBoard ? <span className="muted small"> (updates its tile)</span> : <span className="muted small"> (new tile)</span>}
                  {t.affirmation && <span className="design-affirmation">“{t.affirmation}”</span>}
                  {t.imageIdea && <span className="muted small">Picture idea: {t.imageIdea}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="actions">
        <button className="primary" disabled={picked.size === 0 && !theme} onClick={() => onUse(design, picked, theme)}>Use these</button>
        <button onClick={onClose}>Not now</button>
      </div>
    </div>
  );
}

function TileDialog({ tile, goals, areas, onClose, onSave }: {
  tile: VisionTile | null;
  goals: GoalSummary[];
  areas: Map<number, LifeArea>;
  onClose: () => void;
  onSave: (input: TileInput, file: File | null, dropImage: boolean) => Promise<void>;
}) {
  const [input, setInput] = useState<TileInput>(tile ? toInput(tile) : { goalId: null, title: '', affirmation: '', imageIdea: '', color: null, size: 'M' });
  const [file, setFile] = useState<File | null>(null);
  const [dropImage, setDropImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const goal = input.goalId ? goals.find((g) => g.id === input.goalId) : undefined;
  const areaColor = goal ? areas.get(goal.lifeAreaId)?.color : undefined;
  const set = (patch: Partial<TileInput>) => setInput((i) => ({ ...i, ...patch }));

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="dialog form tile-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={tile ? 'Edit tile' : 'New tile'}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try { await onSave(input, file, dropImage); } finally { setBusy(false); }
        }}
      >
        <h2>{tile ? 'Edit tile' : 'New tile'}</h2>
        <label>
          Goal
          <select value={input.goalId ?? ''} onChange={(e) => {
            const id = e.target.value ? Number(e.target.value) : null;
            const g = goals.find((x) => x.id === id);
            set({ goalId: id, title: input.title.trim() === '' && g ? g.title : input.title });
          }}>
            <option value="">Not linked to a goal</option>
            {goals.filter((g) => g.status !== 'ABANDONED').map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
        <label>
          Title
          <input autoFocus required maxLength={120} value={input.title} onChange={(e) => set({ title: e.target.value })} placeholder={goal?.title ?? 'e.g. Calm mornings'} />
        </label>
        <label>
          Affirmation
          <textarea rows={2} maxLength={300} value={input.affirmation ?? ''} onChange={(e) => set({ affirmation: e.target.value })}
            placeholder="Write it as if it is already true, e.g. “I run three times a week and feel strong.”" />
        </label>
        <label>
          Picture idea
          <input maxLength={300} value={input.imageIdea ?? ''} onChange={(e) => set({ imageIdea: e.target.value })} placeholder="What picture would remind you of this?" />
        </label>
        <div className="row">
          <label>
            Size
            <span className="size-pick" role="radiogroup" aria-label="Tile size">
              {(['S', 'M', 'T', 'L'] as TileSize[]).map((s) => (
                <button type="button" key={s} role="radio" aria-checked={input.size === s} className={input.size === s ? 'on' : ''} onClick={() => set({ size: s })}>
                  <span className={`size-icon size-${s}`} aria-hidden />{SIZE_LABEL[s]}
                </button>
              ))}
            </span>
          </label>
          <label className="narrow">
            Colour
            <input type="color" value={input.color ?? areaColor ?? '#6366f1'} onChange={(e) => set({ color: e.target.value })} />
          </label>
        </div>
        {input.color && <button type="button" className="link-button" onClick={() => set({ color: null })}>Use the life area colour</button>}
        <label>
          Picture
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setDropImage(false); }} />
        </label>
        {tile?.image && !file && (
          <label className="inline-check">
            <input type="checkbox" checked={dropImage} onChange={() => setDropImage(!dropImage)} /> Remove the current picture
          </label>
        )}
        <div className="actions">
          <button type="submit" className="primary" disabled={busy || !input.title.trim()}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
