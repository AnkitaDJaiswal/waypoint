import { useRef, useState } from 'react';
import { isTouch } from './useTouchGrid';

type Spot<L extends string> = { list: L; index: number };
type DragProps<E> = React.HTMLAttributes<E> & { [data: `data-${string}`]: string | number };

/**
 * Drag to reorder, within one list or between lists (native HTML5 drag and drop). With a finger, drag the row by the
 * part marked `data-drag-handle` (its number), so that a swipe anywhere else still scrolls the page.
 * Refs hold the latest values, because a drop can arrive before React re-renders after the last dragover.
 */
export function useSortable<L extends string>(onDrop: (taskId: number, list: L, index: number) => void) {
  const callback = useRef(onDrop);
  callback.current = onDrop;
  const [dragId, setDragIdState] = useState<number | null>(null);
  const [spot, setSpotState] = useState<Spot<L> | null>(null);
  const dragRef = useRef<number | null>(null);
  const spotRef = useRef<Spot<L> | null>(null);
  const setDrag = (v: number | null) => { dragRef.current = v; setDragIdState(v); };
  const setSpot = (v: Spot<L> | null) => { spotRef.current = v; setSpotState(v); };
  const end = () => { setDrag(null); setSpot(null); };
  const finish = () => {
    const id = dragRef.current;
    const at = spotRef.current;
    end();
    if (id !== null && at) callback.current(id, at.list, at.index);
  };

  /** The same drag with a finger: the browser reports no "dragover" there, so we look up what is under the finger. */
  const finger = (taskId: number): React.HTMLAttributes<HTMLDivElement> => ({
    onPointerDown: (e) => {
      if (!(e.target as HTMLElement).closest('[data-drag-handle]')) return;
      e.currentTarget.setPointerCapture(e.pointerId); // the finger may leave the row while dragging
      setDrag(taskId);
    },
    onPointerMove: (e) => {
      if (dragRef.current === null) return;
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-sort-list]');
      if (!under) return;
      const list = under.dataset.sortList as L;
      if (under.dataset.sortIndex === undefined) { // on the card itself, past its rows
        if (spotRef.current?.list !== list) setSpot({ list, index: Number(under.dataset.sortLength) });
        return;
      }
      const { top, height } = under.getBoundingClientRect();
      setSpot({ list, index: Number(under.dataset.sortIndex) + (e.clientY > top + height / 2 ? 1 : 0) });
      under.scrollIntoView({ block: 'nearest' }); // a long list follows the finger
    },
    onPointerUp: finish,
    onPointerCancel: end,
  });

  /** Props for the wrapper around one task row. */
  const item = (taskId: number, list: L, index: number): DragProps<HTMLDivElement> => ({
    ...(isTouch ? finger(taskId) : {}),
    'data-sort-list': list,
    'data-sort-index': index,
    onDragStart: () => setDrag(taskId),
    onDragOver: (e) => {
      if (dragRef.current === null) return;
      e.preventDefault();
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      const i = e.clientY < r.top + r.height / 2 ? index : index + 1;
      if (spotRef.current?.list !== list || spotRef.current.index !== i) setSpot({ list, index: i });
    },
    onDrop: (e) => {
      if (dragRef.current === null) return;
      e.preventDefault();
      e.stopPropagation();
      finish();
    },
    onDragEnd: end,
  });

  /** Props for the whole list area: dropping on empty space adds to the end. */
  const area = (list: L, length: number): DragProps<HTMLElement> => ({
    'data-sort-list': list,
    'data-sort-length': length,
    onDragOver: (e) => {
      if (dragRef.current === null) return;
      e.preventDefault();
      if (spotRef.current?.list !== list) setSpot({ list, index: length });
    },
    onDrop: (e) => {
      if (dragRef.current === null) return;
      e.preventDefault();
      finish();
    },
  });

  /** CSS class showing where the task will land. */
  const marker = (list: L, index: number, length: number) =>
    dragId !== null && spot?.list === list
      ? spot.index === index ? 'drop-before' : index === length - 1 && spot.index === length ? 'drop-after' : ''
      : '';

  const isOver = (list: L) => dragId !== null && spot?.list === list;

  return { dragId, item, area, marker, isOver, startDrag: setDrag, endDrag: end };
}

/** Moves an id to a new place in a list (removing it first if it was already there). */
export function placeAt(ids: number[], id: number, index: number): number[] {
  const at = ids.indexOf(id);
  const out = ids.filter((x) => x !== id);
  out.splice(at >= 0 && at < index ? index - 1 : index, 0, id);
  return out;
}
