import { useRef, useState } from 'react';

/** True on a phone or tablet: no mouse, so no hovering, right-clicking or dragging with a pointer. */
export const isTouch = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;

const HOLD_MS = 450;
/** A finger is never perfectly still; moving more than this many pixels is a swipe, not a press. */
const STILL = 8;

/**
 * In plain words: gives the tick grid its mouse-only actions with a finger. Press and hold a box instead of
 * right-clicking it, and drag a row by its number to reorder. Rows carry `data-row`, boxes `data-day`.
 * With a mouse this does nothing.
 */
export function useTouchGrid({ onHold, onMove }: {
  onHold: (row: number, day: string) => void;
  onMove: (row: number, to: number) => void;
}) {
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const held = useRef(false);
  const drag = useRef<{ row: number; to: number } | null>(null);
  /** The gap the dragged row would land in: 0 is above the first row. */
  const [gap, setGap] = useState<number | null>(null);

  const letGo = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    drag.current = null;
    setGap(null);
  };

  const area: React.HTMLAttributes<HTMLElement> = !isTouch ? {} : {
    onPointerDown: (e) => {
      const target = e.target as HTMLElement;
      const row = Number(target.closest<HTMLElement>('[data-row]')?.dataset.row);
      held.current = false;
      if (target.closest('[data-drag-handle]')) {
        drag.current = { row, to: row };
        e.currentTarget.setPointerCapture(e.pointerId); // the finger may leave the number while dragging
        return;
      }
      const day = target.closest<HTMLElement>('[data-day]')?.dataset.day;
      if (!day) return;
      const timer = window.setTimeout(() => { held.current = true; press.current = null; onHold(row, day); }, HOLD_MS);
      press.current = { x: e.clientX, y: e.clientY, timer };
    },
    onPointerMove: (e) => {
      if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > STILL) letGo();
      if (!drag.current) return;
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-row]');
      if (!over) return;
      const { top, height } = over.getBoundingClientRect();
      drag.current.to = Number(over.dataset.row) + (e.clientY > top + height / 2 ? 1 : 0);
      setGap(drag.current.to);
      over.scrollIntoView({ block: 'nearest' }); // a long list follows the finger
    },
    onPointerUp: () => {
      const moved = drag.current;
      letGo();
      if (moved && moved.to !== moved.row && moved.to !== moved.row + 1) onMove(moved.row, moved.to);
    },
    onPointerCancel: letGo, // the finger turned out to be scrolling
    onClickCapture: (e) => {
      // Lifting the finger after a long press must not also tick the box
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  const marker = (row: number, rows: number) =>
    gap === null ? '' : gap === row ? 'drop-before' : gap === rows && row === rows - 1 ? 'drop-after' : '';

  return { area, marker };
}
