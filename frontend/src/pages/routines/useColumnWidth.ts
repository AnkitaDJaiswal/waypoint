import { useRef, useState } from 'react';

const KEY = 'waypoint.routines.nameWidth';
const MIN = 160;
const MAX = 340; // wider than this would squeeze the 31 day boxes too much
const START = 240;

/**
 * In plain words: lets the "Routine Activities" column be made wider or narrower by dragging its right
 * edge, like a column in a spreadsheet. The width is remembered in this browser, so it stays after a reload.
 */
export function useColumnWidth() {
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(KEY));
    return saved >= MIN && saved <= MAX ? saved : START;
  });
  const [dragging, setDragging] = useState(false);
  const latest = useRef(width);

  /** Props for the small handle on the column's right edge. */
  const handle = {
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = latest.current;
      setDragging(true);
      const move = (ev: MouseEvent) => {
        const next = Math.max(MIN, Math.min(MAX, startWidth + ev.clientX - startX));
        latest.current = next;
        setWidth(next);
      };
      const up = () => {
        setDragging(false);
        localStorage.setItem(KEY, String(latest.current));
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    },
    /** Double-click puts the column back to its normal width. */
    onDoubleClick: () => {
      latest.current = START;
      setWidth(START);
      localStorage.setItem(KEY, String(START));
    },
  };

  return { width, dragging, handle };
}
