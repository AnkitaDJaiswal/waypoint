import { useEffect, useRef, useState } from 'react';
import { backupApi } from '../api';

export default function BackupSettings() {
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    backupApi.status().then((s) => setPending(s.restartRequired)).catch(() => undefined);
  }, []);

  const restore = async (f: File) => {
    setError(null);
    setBusy(true);
    try {
      const r = await backupApi.restore(f);
      setPending(r.restartRequired);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };

  return (
    <div className="panel">
      <h2>Backup</h2>
      <p className="muted small">
        Export saves everything into one zip file: a copy of your database plus a readable JSON version.
        Keep it somewhere safe, like an external disk. Nothing is uploaded anywhere.
      </p>
      <div className="backup-actions">
        <a className="button-link" href={backupApi.exportUrl} download>Export backup</a>
        <label className="month-pick">
          <span>Restore from a backup zip:</span>
          <input ref={file} type="file" accept=".zip" disabled={busy} onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </label>
      </div>
      {error && <p className="error-text">{error}</p>}
      {pending && (
        <div className="card notice">
          <strong>Restore is ready.</strong> Quit Waypoint (Ctrl+C in the terminal) and start it again to switch to the backup.
          Your current data is kept as a safety copy in the <code>backups</code> folder.
          <div className="actions">
            <button onClick={() => backupApi.cancel().then((s) => setPending(s.restartRequired)).catch((e: Error) => setError(e.message))}>
              Cancel restore
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
