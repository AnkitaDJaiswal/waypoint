/**
 * In plain words: lets you select and copy words anywhere in the app, even on rows you can drag.
 *
 * Browsers start a drag (not a text selection) when you press inside a draggable row, so the words
 * on tasks, routines and goals could not be copied. This listener watches where the mouse hovers:
 *
 *   mouse over the words        -> the row is "paused" as draggable, so pressing and moving
 *                                  selects text as usual (then Cmd+C copies it)
 *   mouse over the empty space  -> the row is draggable again and drags as before
 *   mouse over a row number     -> always drags (marked data-drag-handle), so a row whose words
 *                                  fill the whole line can still be moved
 *
 * It has to happen on hover, before the press: browsers decide "drag or select" the moment the
 * button goes down. One small listener for the whole app, so no list needs its own code for it.
 */
export function installSelectableText(doc: Document = document): void {
  let paused: HTMLElement | null = null; // the row we switched off, to switch back on later

  const resume = () => {
    if (paused) paused.draggable = true;
    paused = null;
  };

  doc.addEventListener('mousemove', (e) => {
    if (e.buttons !== 0) return; // never change anything in the middle of a drag or a selection
    const target = e.target as Element | null;
    const row = (target?.closest?.('[draggable="true"]') ?? (paused?.contains(target) ? paused : null)) as HTMLElement | null;
    const onHandle = target?.closest?.('[data-drag-handle]') != null;
    const inBox = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement; // an edit box
    const overWords = row !== null && !onHandle && (inBox || isOverText(doc, e.clientX, e.clientY));

    if (paused && (paused !== row || !overWords)) resume();
    if (row && overWords && row.draggable) {
      row.draggable = false;
      paused = row;
    }
  }, true);
}

/** True when the point sits on actual letters (not on padding or the blank end of a line). */
function isOverText(doc: Document, x: number, y: number): boolean {
  const range = doc.caretRangeFromPoint?.(x, y);
  const node = range?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return false;
  const words = doc.createRange();
  words.selectNodeContents(node);
  return Array.from(words.getClientRects()).some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
}
