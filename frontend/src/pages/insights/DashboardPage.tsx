import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  addMonths, aiApi, formatMonthLong, insightsApi, todayIso,
  type BoardTask, type MonthBoard, type PeriodKind, type PeriodStats, type Trends,
} from '../../api';
import AiButton from '../../components/AiButton';
import { useAiReady } from '../../hooks/useAi';

const COUNTS: Record<PeriodKind, number> = { week: 12, month: 12, quarter: 8 };
const NAMES: Record<PeriodKind, string> = { week: 'week', month: 'month', quarter: 'quarter' };

const pct = (done: number, total: number) => (total > 0 ? Math.round((done * 100) / total) : null);

export default function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const period = (params.get('period') as PeriodKind) ?? 'week';
  const month = params.get('month') ?? todayIso().slice(0, 7);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [board, setBoard] = useState<MonthBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const aiReady = useAiReady();
  const [explained, setExplained] = useState<{ period: PeriodKind; text: string } | null>(null);

  useEffect(() => {
    insightsApi.trends(period, COUNTS[period]).then(setTrends).catch((e: Error) => setError(e.message));
  }, [period]);
  useEffect(() => {
    insightsApi.board(month).then(setBoard).catch((e: Error) => setError(e.message));
  }, [month]);

  const set = (next: Record<string, string>) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => p.set(k, v));
    setParams(p);
  };

  const areaColor = (id: number | null) => trends?.areas.find((a) => a.id === id)?.color ?? 'var(--line)';

  return (
    <section className="wide">
      <header className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Am I improving? Each number is compared with the previous {NAMES[period]}.</p>
        </div>
        <div className="period-switch" role="group" aria-label="Period">
          {(['week', 'month', 'quarter'] as PeriodKind[]).map((p) => (
            <button key={p} className={p === period ? 'on' : ''} aria-pressed={p === period} onClick={() => set({ period: p })}>
              {p === 'week' ? 'Weekly' : p === 'month' ? 'Monthly' : 'Quarterly'}
            </button>
          ))}
        </div>
      </header>

      {error && <div className="card error">{error}</div>}

      {trends && <Summary trends={trends} period={period} />}

      {aiReady && trends && (
        explained?.period === period ? (
          <div className="ai-box">
            <span className="ai-label">AI · what your {NAMES[period]}ly numbers say</span>
            <p style={{ margin: 0 }}>{explained.text}</p>
            <div className="actions"><button onClick={() => setExplained(null)}>Close</button></div>
          </div>
        ) : (
          <div className="actions">
            <AiButton
              label="Explain My Trends"
              busyLabel="Reading your numbers…"
              onClick={async () => setExplained({ period, text: (await aiApi.explain(period)).text })}
            />
          </div>
        )
      )}

      {trends && (
        <div className="chart-grid">
          <div className="panel chart">
            <h2>Tasks Done vs Planned</h2>
            <BarChart periods={trends.periods} />
            <div className="legend">
              <span><span className="swatch" style={{ background: 'var(--line)' }} />Planned</span>
              <span><span className="swatch" style={{ background: 'var(--accent)' }} />Done</span>
            </div>
          </div>
          <div className="panel chart">
            <h2>Routines by Life Area</h2>
            {trends.routinesByArea.length === 0 ? (
              <p className="empty">No routines tracked yet. Add some on the Routines page.</p>
            ) : (
              <>
                <LineChart
                  labels={trends.periods.map((p) => p.label)}
                  series={[
                    { name: 'All Routines', color: 'var(--text)', values: trends.periods.map((p) => p.routineRate), dashed: true },
                    ...trends.routinesByArea.map((r) => ({
                      name: trends.areas.find((a) => a.id === r.lifeAreaId)?.name ?? 'No area',
                      color: areaColor(r.lifeAreaId),
                      values: r.rates,
                    })),
                  ]}
                />
              </>
            )}
          </div>
        </div>
      )}

      {trends && (
        <div className="panel">
          <h2>Annual Goals This Year</h2>
          {trends.goals.length === 0 ? (
            <p className="empty">No goals with a numeric target yet.</p>
          ) : (
            <ul className="goal-trends">
              {trends.goals.map((g) => {
                const last = g.percents[g.percents.length - 1];
                return (
                  <li key={g.goalId}>
                    <span>
                      <span className="dot" style={{ background: areaColor(g.lifeAreaId) }} />
                      <Link to={`/goals/${g.goalId}`}>{g.title}</Link>
                      {g.status !== 'ACTIVE' && <span className="chip" style={{ marginLeft: 8 }}>{g.status.toLowerCase()}</span>}
                    </span>
                    <Sparkline values={g.percents} color={areaColor(g.lifeAreaId)} />
                    <span className="pct">{last === null ? '–' : `${last}%`}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="muted small">The small line shows progress toward each target at the end of every {NAMES[period]}.</p>
        </div>
      )}

      <div className="panel">
        <div className="page-head" style={{ marginBottom: 8 }}>
          <h2>Month Board · {formatMonthLong(month)}</h2>
          <div className="year-switch" role="group" aria-label="Month">
            <button onClick={() => set({ month: addMonths(month, -1) })} aria-label="Previous month">‹</button>
            <button onClick={() => set({ month: addMonths(month, 1) })} aria-label="Next month">›</button>
          </div>
        </div>
        {board && <Board board={board} color={areaColor} />}
      </div>
    </section>
  );
}

function Summary({ trends, period }: { trends: Trends; period: PeriodKind }) {
  const n = trends.periods.length;
  const cur = trends.periods[n - 1];
  const prev = n > 1 ? trends.periods[n - 2] : null;
  const name = NAMES[period];
  const tiles: { label: string; value: string; sub: string; now: number | null; before: number | null; unit: string }[] = [
    {
      label: `Tasks done this ${name}`,
      value: `${cur.tasksDone}`,
      sub: `of ${cur.tasksPlanned} planned`,
      now: cur.tasksDone,
      before: prev?.tasksDone ?? null,
      unit: '',
    },
    {
      label: 'Weekly Top 5 Completed',
      value: cur.prioritiesSet ? `${cur.prioritiesDone} of ${cur.prioritiesSet}` : '–',
      sub: cur.prioritiesSet ? `${pct(cur.prioritiesDone, cur.prioritiesSet)}%` : 'No priorities set',
      now: pct(cur.prioritiesDone, cur.prioritiesSet),
      before: prev ? pct(prev.prioritiesDone, prev.prioritiesSet) : null,
      unit: ' pts',
    },
    {
      label: 'Routines Kept',
      value: cur.routineRate === null ? '–' : `${cur.routineRate}%`,
      sub: `${cur.routineDone} of ${cur.routinePossible} ticks so far`,
      now: cur.routineRate,
      before: prev?.routineRate ?? null,
      unit: ' pts',
    },
  ];
  return (
    <div className="stat-row">
      {tiles.map((t) => (
        <div className="stat" key={t.label}>
          <div className="stat-label">{t.label}</div>
          <div className="stat-value">{t.value}</div>
          <div className="stat-sub">
            {t.sub}
            {t.now !== null && t.before !== null && <Delta diff={t.now - t.before} unit={t.unit} name={name} />}
          </div>
        </div>
      ))}
    </div>
  );
}

function Delta({ diff, unit, name }: { diff: number; unit: string; name: string }) {
  if (diff === 0) return <span> · same as last {name}</span>;
  return (
    <span className={`delta ${diff > 0 ? 'up' : 'down'}`}>
      {' · '}
      {diff > 0 ? '▲' : '▼'} {Math.abs(diff)}
      {unit} vs last {name}
    </span>
  );
}

// --- charts: plain SVG so nothing extra is downloaded ---

const W = 460;
const H = 180;
const PAD = { l: 28, r: 8, t: 10, b: 22 };

function BarChart({ periods }: { periods: PeriodStats[] }) {
  const max = Math.max(1, ...periods.map((p) => Math.max(p.tasksPlanned, p.tasksDone)));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / periods.length;
  const bw = Math.min(26, slot * 0.6);
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tasks done versus planned per period">
      {ticks(top, step).map((v) => (
        <g key={v}>
          <line className="gridline" x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
          <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      {periods.map((p, i) => {
        const x = PAD.l + slot * i + (slot - bw) / 2;
        return (
          <g key={p.start}>
            <title>{`${p.label}: ${p.tasksDone} done of ${p.tasksPlanned} planned`}</title>
            <rect className="bar-planned" x={x} width={bw} y={y(p.tasksPlanned)} height={ih + PAD.t - y(p.tasksPlanned)} rx={3} />
            <rect className="bar-done" x={x + bw * 0.2} width={bw * 0.6} y={y(p.tasksDone)} height={ih + PAD.t - y(p.tasksDone)} rx={2} />
            <text x={x + bw / 2} y={H - 6} textAnchor="middle" className={p.current ? 'current-label' : ''}>{p.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

type Series = { name: string; color: string; values: (number | null)[]; dashed?: boolean };

function LineChart({ labels, series }: { labels: string[]; series: Series[] }) {
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (labels.length === 1 ? iw / 2 : (iw * i) / (labels.length - 1));
  const y = (v: number) => PAD.t + ih - (v / 100) * ih;
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Routine completion rate per life area">
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line className="gridline" x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className={i === labels.length - 1 ? 'current-label' : ''}>
            {labels.length > 8 && i % 2 === 1 && i !== labels.length - 1 ? '' : l}
          </text>
        ))}
        {series.map((s) => (
          <g key={s.name}>
            <path className="line" d={path(s.values, x, y)} stroke={s.color} strokeDasharray={s.dashed ? '4 4' : undefined} />
            {s.values.map((v, i) =>
              v === null ? null : (
                <circle key={i} cx={x(i)} cy={y(v)} r={2.5} fill={s.color}>
                  <title>{`${s.name}, ${labels[i]}: ${v}%`}</title>
                </circle>
              ),
            )}
          </g>
        ))}
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}><span className="swatch" style={{ background: s.color }} />{s.name}</span>
        ))}
      </div>
    </>
  );
}

function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const w = 140, h = 28;
  const x = (i: number) => (values.length === 1 ? w / 2 : (w * i) / (values.length - 1));
  const y = (v: number) => h - 2 - (Math.min(v, 100) / 100) * (h - 4);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <line x1={0} x2={w} y1={y(100)} y2={y(100)} stroke="var(--line)" strokeDasharray="2 3" />
      <path d={path(values, x, y)} fill="none" stroke={color} strokeWidth={2} />
    </svg>
  );
}

/** A line path that breaks at missing values instead of dropping to zero. */
function path(values: (number | null)[], x: (i: number) => number, y: (v: number) => number) {
  let d = '';
  let pen = false;
  values.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
    pen = true;
  });
  return d;
}

function niceStep(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag);
}
function ticks(top: number, step: number) {
  const out: number[] = [];
  for (let v = 0; v <= top; v += step) out.push(v);
  return out;
}

function Board({ board, color }: { board: MonthBoard; color: (id: number | null) => string }) {
  const total = board.toDo.length + board.planned.length + board.done.length;
  const p = pct(board.done.length, total);
  const cols: [string, BoardTask[], string][] = [
    ['To Do', board.toDo, 'In the backlog, not in a week yet'],
    ['Planned', board.planned, 'In a week, not done'],
    ['Done', board.done, ''],
  ];
  return (
    <>
      <div className="board-progress">
        <div className="goal-numbers">
          <span>{board.done.length} of {total} tasks done</span>
          <span>{p === null ? '' : `${p}%`}{board.dropped > 0 && ` · ${board.dropped} dropped`}</span>
        </div>
        <div className="progress"><div className="progress-fill" style={{ width: `${p ?? 0}%` }} /></div>
      </div>
      <div className="board">
        {cols.map(([title, tasks, hint]) => (
          <div className="board-col" key={title}>
            <h3><span>{title}</span><span className="muted">{tasks.length}</span></h3>
            {tasks.length === 0 && <p className="empty small">{hint || 'Nothing yet'}</p>}
            {tasks.slice(0, 12).map((t) => (
              <div className="board-card" key={t.id} style={{ borderLeftColor: color(t.lifeAreaId) }}>
                {t.title}
                <span className="task-sub">{t.doneDate ? `Done ${t.doneDate.slice(5)}` : t.plannedDate ? `Day ${t.plannedDate.slice(5)}` : t.plannedWeek ? `Week ${Number(t.plannedWeek.slice(6))}` : ''}</span>
              </div>
            ))}
            {tasks.length > 12 && <span className="board-more">+ {tasks.length - 12} more</span>}
          </div>
        ))}
      </div>
      <p className="muted small">Move tasks between columns on the <Link to={`/backlog?month=${board.month}`}>Month backlog</Link> and Week pages.</p>
    </>
  );
}
