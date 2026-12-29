import { useRef, useState, type ReactNode } from 'react';
import { toast } from '../../components/Toast';
import type { PhoneServer } from '../engine/phoneServer';

/** In plain words: the "Get from Mac" button. It opens Files, reads the chosen file and brings it in. */
export default function FileFromMac({ server, onDone, onError, className, children }: {
  server: PhoneServer;
  onDone: () => void;
  onError: (message: string | null) => void;
  className: string;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const read = async (file: File) => {
    setBusy(true);
    onError(null);
    try {
      const changed = await server.getFromMac(await file.text());
      toast(changed === 0 ? 'Already up to date with that file' : `Brought in ${changed} ${changed === 1 ? 'change' : 'changes'} from your Mac`);
      onDone();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Reading…' : children}</button>
      <input ref={input} type="file" accept=".json,application/json" hidden aria-label="File from the Mac"
        onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
    </>
  );
}
