type Props = { title: string; purpose: string; phase: number };

export default function Placeholder({ title, purpose, phase }: Props) {
  return (
    <section>
      <h1>{title}</h1>
      <p className="muted">{purpose}</p>
      <div className="card">Coming in Phase {phase}.</div>
    </section>
  );
}
