import { useState } from 'react';
import { toast } from '../../components/Toast';
import type { PhoneServer } from '../engine/phoneServer';
import type { SyncFile } from '../engine/sync';
import FileFromMac from './FileFromMac';

const FILE_NAME = 'waypoint-from-iphone.json';

/**
 * In plain words: the Sync page: Send to Mac, Get from Mac, and when each last happened. The file goes through the
 * iPhone's own "Save to Files", so Waypoint itself never touches the internet.
 */
export default function SyncScreen({ server, status, onChanged, onReplaced }: {
  server: PhoneServer;
  status: ReturnType<PhoneServer['status']>;
  onChanged: () => void;
  onReplaced: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const send = async () => {
    setError(null);
    const file = server.fileForMac();
    try {
      if (!(await handOver(file))) return; // closed the Share window without saving
      await server.sent(file);
      toast('Sent. The Mac picks it up when Waypoint is open there.');
      onChanged();
    } catch (e) {
      setError(`The file couldn't be saved: ${(e as Error).message}`);
    }
  };

  return (
    <>
      <header className="phone-head"><div><h1>Sync with Mac</h1><span className="muted">Through your own iCloud Drive</span></div></header>
      {error && <div className="card error">{error}</div>}
      {status.sample && (
        <div className="panel accent-amber">
          <h2>You Are Using Sample Data</h2>
          <p className="muted small">Try "Send to Mac" as much as you like: the Mac only says that a test file arrived and changes nothing.</p>
          {leaving ? (
            <button type="button" className="big remove" onClick={() => server.eraseAll().then(onReplaced)}>Yes, Clear the Sample</button>
          ) : (
            <button type="button" className="big" onClick={() => setLeaving(true)}>Clear the Sample Data</button>
          )}
        </div>
      )}
      <div className="panel accent-blue">
        <h2 className="card-title">Send to Mac <span className="card-count">{when(status.lastSent, 'Never sent')}</span></h2>
        <p className="muted small">
          {status.unsent > 0 ? <b className="unsent">You have changes that are not sent yet.</b> : 'Everything on this iPhone has been sent.'}{' '}
          The file is your backup too.
        </p>
        <button type="button" className="big primary" onClick={send}>Send to Mac</button>
        <p className="muted small">Tap <b>Save to Files</b>, choose <b>iCloud Drive → Waypoint</b>, then <b>Save</b>. If it asks, tap <b>Replace</b>.</p>
      </div>
      <div className="panel accent-blue">
        <h2 className="card-title">Get from Mac <span className="card-count">{when(status.lastReceived, 'Never')}</span></h2>
        <p className="muted small">Brings in what you changed on the Mac. If you changed the same thing on both, the later change stays.</p>
        <FileFromMac server={server} onDone={onReplaced} onError={setError} className="big">Get from Mac</FileFromMac>
        <p className="muted small">Pick <b>waypoint-from-mac.json</b> in <b>iCloud Drive → Waypoint</b>.</p>
      </div>
      <p className="muted small phone-note">Deleting the Waypoint icon can delete the data on this iPhone. Send to Mac first.</p>
    </>
  );
}

/** Opens the iPhone's Share window (or downloads the file where there is none). False when it was closed. */
async function handOver(content: SyncFile): Promise<boolean> {
  const file = new File([JSON.stringify(content)], FILE_NAME, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      throw e;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}

function when(moment: string | null, never: string): string {
  return moment ? new Date(moment).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : never;
}
