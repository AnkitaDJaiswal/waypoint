import { useEffect, useState } from 'react';

/** How many day boxes fit beside the names on an upright iPhone. */
export const WINDOW = 7;

/** Keeps the seven days inside the month: the first one is never before the 1st, the last never after the month's end. */
const inside = (first: number, days: number) => Math.max(0, Math.min(first, days - WINDOW));

/** The seven days to open on: they end today, so the days to catch up on are in view. Another month opens on its 1st. */
export function openingWindow(days: string[], today: string): number {
  const at = days.indexOf(today);
  return at < 0 ? 0 : inside(at - WINDOW + 1, days.length);
}

/** One step back (-1) or on (1) by a week. At the edge of the month it stops there, so seven days are always shown. */
export const stepWindow = (first: number, step: -1 | 1, days: number) => inside(first + step * WINDOW, days);

/** In plain words: which seven days of the month the iPhone shows, and the two arrows that change them. */
export function useDayWindow(month: string, days: string[], today: string) {
  const [first, setFirst] = useState(() => openingWindow(days, today));
  // Only another month or a new day starts afresh, not every tick
  useEffect(() => setFirst(openingWindow(days, today)), [month, today]);
  return {
    shown: days.slice(first, first + WINDOW),
    back: first > 0 ? () => setFirst(stepWindow(first, -1, days.length)) : undefined,
    on: first + WINDOW < days.length ? () => setFirst(stepWindow(first, 1, days.length)) : undefined,
  };
}
