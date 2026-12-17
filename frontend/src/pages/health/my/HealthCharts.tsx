import { formatDate, type Point } from '../../../api';

/**
 * In plain words: the two small charts of My Health, drawn as plain SVG (no chart library, nothing leaves the
 * computer). The weight line draws itself over the dashed plan line; the step bars grow from the bottom.
 */

const W = 420;
const H = 160;
const PAD = { l: 34, r: 10, t: 12, b: 22 };
const time = (iso: string) => Date.parse(`${iso}T12:00:00`);

export function WeightChart({ year, actual, plan }: { year: number; actual: Point[]; plan: Point[] }) {
  const all = [...actual, ...plan].map((p) => p.value);
  if (all.length === 0) {
    return <p className="muted mh-chart-empty">Your weight line starts with the first monthly check-in.</p>;
  }
  const lo = Math.floor(Math.min(...all) - 1);
  const hi = Math.ceil(Math.max(...all) + 1);
  const t0 = time(`${year}-01-01`);
  const t1 = time(`${year}-12-31`);
  const x = (iso: string) => PAD.l + ((time(iso) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + ((hi - v) / (hi - lo)) * (H - PAD.t - PAD.b);
  const path = (ps: Point[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  return (
    <svg className="mh-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weight by month, with the plan as a dashed line">
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="grid" />
          <text x={PAD.l - 6} y={y(v) + 4} className="axis" textAnchor="end">{Math.round(v)}</text>
        </g>
      ))}
      {months.map((m, i) => (
        <text key={i} x={x(`${year}-${String(i + 1).padStart(2, '0')}-15`)} y={H - 6} className="axis" textAnchor="middle">{m}</text>
      ))}
      {plan.length > 1 && <path d={path(plan)} className="plan" />}
      {actual.length > 1 && <path d={path(actual)} className="actual draw" pathLength={1} />}
      {actual.map((p) => (
        <circle key={p.day} cx={x(p.day)} cy={y(p.value)} r={3.5} className="actual-dot">
          <title>{formatDate(p.day)}: {p.value} kg</title>
        </circle>
      ))}
    </svg>
  );
}

export function StepsChart({ month, days, target }: { month: string; days: Point[]; target: number }) {
  if (days.length === 0) {
    return <p className="muted mh-chart-empty">Steps typed on Today show here as bars.</p>;
  }
  const [y, m] = month.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  const max = Math.max(target, ...days.map((d) => d.value)) * 1.1;
  const bw = (W - PAD.l - PAD.r) / n;
  const yv = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  return (
    <svg className="mh-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Steps each day this month, with the target line">
      <line x1={PAD.l} x2={W - PAD.r} y1={yv(target)} y2={yv(target)} className="target" />
      <text x={PAD.l - 6} y={yv(target) + 4} className="axis" textAnchor="end">{target >= 1000 ? `${Math.round(target / 100) / 10}k` : target}</text>
      {days.map((d, i) => {
        const day = Number(d.day.slice(8));
        const h = H - PAD.b - yv(d.value);
        return (
          <rect key={d.day} x={PAD.l + (day - 1) * bw + 1} y={yv(d.value)} width={bw - 2} height={h} rx={2}
            className={`bar grow ${d.value >= target ? 'met' : ''}`} style={{ animationDelay: `${i * 25}ms` }}>
            <title>{formatDate(d.day)}: {d.value.toLocaleString()} steps</title>
          </rect>
        );
      })}
      {[1, 8, 15, 22, 29].filter((d) => d <= n).map((d) => (
        <text key={d} x={PAD.l + (d - 0.5) * bw} y={H - 6} className="axis" textAnchor="middle">{d}</text>
      ))}
    </svg>
  );
}
