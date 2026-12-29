import { useEffect, useState } from 'react';
import LifeAreasSettings from './LifeAreasSettings';
import BackupSettings from './BackupSettings';
import AiSettings from './AiSettings';
import PhoneSyncSettings from './PhoneSyncSettings';
import HealthSettings from './health/HealthSettings';

type SystemInfo = { name: string; version: string; dataDir: string; schemaVersion: number };

export default function Settings() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/system/info')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setInfo)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <section>
      <h1>Settings</h1>
      {error && <div className="card error">Could not reach the Waypoint server: {error}</div>}
      {info && (
        <dl className="card facts">
          <dt>Version</dt>
          <dd>{info.version}</dd>
          <dt>Your data folder</dt>
          <dd><code>{info.dataDir}</code></dd>
          <dt>Database schema</dt>
          <dd>v{info.schemaVersion}</dd>
        </dl>
      )}
      <p className="muted">Everything you write stays in this folder on this computer, unless you switch on iPhone Sync below.</p>
      <LifeAreasSettings />
      <HealthSettings />
      <AiSettings />
      <PhoneSyncSettings />
      <BackupSettings />
    </section>
  );
}
