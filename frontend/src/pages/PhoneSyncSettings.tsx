import { useEffect, useState } from 'react';
import { phoneSyncApi, type PhoneSyncStatus } from '../api';

const APP_ADDRESS = 'https://ankitadjaiswal.github.io/waypoint/';

/** In plain words: the iPhone Sync card in Settings: switch it on, see when each side last sent, and "Sync Now". */
export default function PhoneSyncSettings() {
  const [status, setStatus] = useState<PhoneSyncStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** When "Sync Now" last finished, so every press visibly does something. */
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = (action: () => Promise<PhoneSyncStatus>) => {
    setError(null);
    return action().then((s) => {
      setStatus(s);
      if (s.changes > 0) window.dispatchEvent(new Event('app-activity'));
    }).catch((e: Error) => setError(e.message));
  };
  const syncNow = () => {
    setBusy(true);
    return run(phoneSyncApi.check)
      .then(() => setCheckedAt(new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })))
      .finally(() => setBusy(false));
  };
  useEffect(() => { run(phoneSyncApi.status); }, []);

  return (
    <div className="panel">
      <h2>iPhone Sync</h2>
      <p className="muted small">
        Keeps Daily Routines the same on this Mac and in Waypoint on your iPhone, through one small file each way in your
        own iCloud Drive. The later change wins. Off by default; nothing is written to iCloud while it is off.
      </p>
      {status && (
        <>
          <label className="phone-sync-switch">
            <input type="checkbox" checked={status.on} onChange={(e) => { const on = e.target.checked; run(() => phoneSyncApi.turn(on)); }} />
            <span>Sync with my iPhone</span>
          </label>
          {status.on && (
            <>
              <dl className="facts">
                <dt>From the iPhone</dt><dd>{when(status.lastReceived)}</dd>
                <dt>From this Mac</dt><dd>{when(status.lastSent)}</dd>
                <dt>Folder</dt><dd><code>{status.folder}</code></dd>
              </dl>
              {status.message && <p className="card notice" role="status">{status.message}</p>}
              <div className="backup-actions phone-sync-now">
                <button type="button" disabled={busy} onClick={syncNow}>{busy ? 'Syncing…' : 'Sync Now'}</button>
                {checkedAt && !error && <span className="muted small">Checked at {checkedAt}</span>}
              </div>
              <p className="muted small">On the iPhone, open {APP_ADDRESS} in Safari and add it to the Home Screen.</p>
            </>
          )}
        </>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

function when(moment: string | null): string {
  return moment ? new Date(moment).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : 'Nothing yet';
}
