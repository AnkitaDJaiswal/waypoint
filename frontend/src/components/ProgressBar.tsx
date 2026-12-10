type Props = { percent: number | null; color?: string; label?: string };

export default function ProgressBar({ percent, color, label }: Props) {
  const value = percent ?? 0;
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label ?? 'Progress'}
    >
      <div className="progress-fill" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}
