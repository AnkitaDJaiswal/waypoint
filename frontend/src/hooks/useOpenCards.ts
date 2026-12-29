import { useSyncExternalStore } from 'react';

/**
 * In plain words: remembers which of Today's folded cards are open on the iPhone. The card itself and the jump buttons
 * above the page both use it. It lives in memory only, so every card is folded again the next time the app is opened.
 */
let open: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

const change = (next: Set<string>) => {
  open = next;
  listeners.forEach((tell) => tell());
};

export const isCardOpen = (id: string) => open.has(id);
export const openCard = (id: string) => change(new Set(open).add(id));
export const foldCard = (id: string) => change(new Set([...open].filter((other) => other !== id)));

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};

export const useCardOpen = (id: string) => useSyncExternalStore(listen, () => isCardOpen(id));
