import { useState } from 'react';
import type { PhoneServer } from '../engine/phoneServer';
import FileFromMac from './FileFromMac';

/** In plain words: the first page on an empty phone: bring your data over, try a sample, or start fresh. */
export default function Welcome({ server, onReady }: { server: PhoneServer; onReady: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const trySample = () => server.loadSample().then(onReady).catch((e: Error) => setError(e.message));
  return (
    <main className="phone-page welcome">
      <img src="./icon-180.png" alt="" width={76} height={76} />
      <h1>Welcome to Waypoint</h1>
      <p className="muted">Everything you write stays on this iPhone.</p>
      {error && <div className="card error">{error}</div>}
      <div className="panel accent-blue">
        <h2>Just Trying It?</h2>
        <p className="muted small">Fills the app with made-up routines. They are never mixed with your real data.</p>
        <button type="button" className="big primary" onClick={trySample}>Try with Sample Data</button>
      </div>
      <div className="panel accent-blue">
        <h2>Use Your Own Data</h2>
        <p className="muted small">On the Mac, switch on Settings → iPhone Sync first. Then pick <b>waypoint-from-mac.json</b> in iCloud Drive → Waypoint.</p>
        <FileFromMac server={server} onDone={onReady} onError={setError} className="big">Get from Mac</FileFromMac>
        <button type="button" className="big quiet" onClick={onReady}>Start with an Empty List</button>
      </div>
    </main>
  );
}
