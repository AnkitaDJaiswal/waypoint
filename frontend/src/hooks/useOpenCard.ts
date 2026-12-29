import { useSyncExternalStore } from 'react';

/** Today's Top 3 Priorities: the first card, open whenever the app is opened. */
const FIRST = 'top';

/**
 * In plain words: remembers which one of Today's cards is open on the iPhone. Opening a card folds all the others. The
 * cards and the jump buttons above them both use it. It lives in memory only, so the app always opens on the Top 3.
 */
let open: string | null = FIRST;
const listeners = new Set<() => void>();

const change = (next: string | null) => {
  open = next;
  listeners.forEach((tell) => tell());
};

export const getOpenCard = () => open;
export const foldAll = () => change(null);

/** Opens a card, folds the others and scrolls to it. */
export const openCard = (id: string) => {
  change(id);
  if (typeof document === 'undefined') return;
  // Wait until the cards are drawn, because a card that folds above this one moves it up the page
  requestAnimationFrame(() => {
    if (id === FIRST) window.scrollTo({ top: 0, behavior: 'smooth' });
    else document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
};

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};

export const useOpenCard = () => useSyncExternalStore(listen, getOpenCard);
