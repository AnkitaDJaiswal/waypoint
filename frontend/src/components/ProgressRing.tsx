import type { ReactNode } from 'react';

/**
 * A round progress ring. The routines ring on Today is green and small; the Month Progress ring is teal and big.
 * Whatever is passed as children is drawn in the middle (for example "4/15" over "tasks done").
 */
export default function ProgressRing({ fraction, size = 70, stroke = 8, tone = 'green', label, children }: {
  fraction: number;
  size?: number;
  stroke?: number;
  tone?: 'green' | 'teal';
  label: string;
  children: ReactNode;
}) {
  const c = size / 2;
  const r = c - stroke / 2 - 3;
  const around = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <svg className={`routine-ring ring-${tone}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={c} cy={c} r={r} className="ring-track" style={{ strokeWidth: stroke }} />
      <circle cx={c} cy={c} r={r} className="ring-fill" style={{ strokeWidth: stroke }} strokeDasharray={around}
        strokeDashoffset={around * (1 - f)} transform={`rotate(-90 ${c} ${c})`} />
      {children}
    </svg>
  );
}
