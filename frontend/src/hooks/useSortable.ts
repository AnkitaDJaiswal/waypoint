import { useRef, useState } from 'react';

type Spot<L extends string> = { list: L; index: number };

/**
 * Drag to reorder, within one list or between lists (native HTML5 drag and drop).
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

  /** Props for the wrapper around one task row. */
  const item = (taskId: number, list: L, index: number): React.HTMLAttributes<HTMLDivElement> => ({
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
  const area = (list: L, length: number): React.HTMLAttributes<HTMLElement> => ({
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
