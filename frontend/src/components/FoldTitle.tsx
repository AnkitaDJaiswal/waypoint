import { useState, type ReactNode } from 'react';

/**
 * In plain words: the title line of a card that can be minimized. A small ▾ arrow sits before the title; click the
 * arrow or the title and the card folds to this one line (▸), click again and it opens. The count on the right
 * ("2 of 5 done") stays visible while folded. The app remembers each card's choice on this computer, so a card you
 * minimized stays minimized on other days and after a restart.
 */
export default function FoldTitle({ title, count, folded, onToggle }: {
  title: string;
  /** The "x of y done" text on the right, if any. */
  count?: ReactNode;
  folded: boolean;
  onToggle: () => void;
}) {
  return (
    <h2 className={`card-title fold-title ${folded ? 'is-folded' : ''}`}>
      <button type="button" className="fold-toggle" aria-expanded={!folded} onClick={onToggle}
        title={folded ? `Show ${title}` : `Minimize ${title}`}>
        <span className="fold-arrow" aria-hidden>{folded ? '▸' : '▾'}</span>
        {title}
      </button>
      {count}
    </h2>
  );
}

/** Whether a card is folded, remembered on this computer under the card's own name. */
export function useFolded(card: string): [boolean, () => void] {
  const key = `waypoint.folded.${card}`;
  const [folded, setFolded] = useState(() => localStorage.getItem(key) === 'true');
  const toggle = () => setFolded((was) => {
    localStorage.setItem(key, String(!was));
    return !was;
  });
  return [folded, toggle];
}
