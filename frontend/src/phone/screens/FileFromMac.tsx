import { useState } from 'react';
import { toast } from '../../components/Toast';
import type { PhoneServer } from '../engine/phoneServer';

/**
 * In plain words: the "Get from Mac" button. It opens Files, reads the chosen file and brings it in.
 * The iPhone's own file field lies invisibly over the button, so a tap lands on the field itself; opening a hidden
 * field from code is less dependable on an iPhone. Any file can be picked, because the iPhone may grey out a file whose type
 * it isn't sure of; the engine then checks what is inside. A problem shows right below the button.
 */
export default function FileFromMac({ server, onDone }: {
  server: PhoneServer;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const read = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const changed = await server.getFromMac(await file.text());
      toast(changed === 0 ? 'Already up to date with that file' : `Brought in ${changed} ${changed === 1 ? 'change' : 'changes'} from your Mac`);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="big file-button">
        {busy ? 'Reading…' : 'Get from Mac'}
        <input type="file" aria-label="Get from Mac" disabled={busy} onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) read(file);
          e.target.value = ''; // so the same file can be picked again
        }} />
      </div>
      {error && <p className="error-text" role="alert" ref={bringIntoView}>{error}</p>}
      <p className="muted small">
        Pick <b>waypoint-from-mac.json</b> in <b>iCloud Drive → Waypoint</b>. Not there? On the Mac, open Waypoint and switch
        on <b>Settings → iPhone Sync</b> first.
      </p>
    </>
  );
}

/** The bar at the bottom could cover the message, so the page moves until it is in the middle. */
const bringIntoView = (message: HTMLElement | null) => message?.scrollIntoView({ block: 'center' });
