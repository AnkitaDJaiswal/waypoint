import { useState } from 'react';
import HealthTargetsWindow from './HealthTargetsWindow';

/** In plain words: the "Health Targets" card in Settings. Opens the same targets window as Today's ✎ Edit. */
export default function HealthSettings() {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel">
      <h2>Health Targets</h2>
      <p className="muted small">Your daily goals for Today's Health: water, wake and sleep times, calories, protein, steps and your weigh-in day.</p>
      <button onClick={() => setOpen(true)}>⚙ Change My Targets</button>
      {open && <HealthTargetsWindow onClose={() => setOpen(false)} onSaved={() => setOpen(false)} />}
    </div>
  );
}
