import { useEffect, useRef } from 'react';

/** In plain words: closes an open menu when you press anywhere outside it. Put the returned ref on the menu's box. */
export function useCloseOutside<E extends HTMLElement>(open: boolean, close: () => void) {
  const box = useRef<E>(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) latest.current(); };
    document.addEventListener('pointerdown', press);
    return () => document.removeEventListener('pointerdown', press);
  }, [open]);
  return box;
}
