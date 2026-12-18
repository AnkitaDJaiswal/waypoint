/**
 * In plain words: the small ▴ / ▾ button at the top right of a card. ▴ minimizes the card to its title line,
 * ▾ opens it again. Used on the Month Backlog and Week Planning tabs so every card folds the same way.
 */
export default function FoldButton({ folded, onToggle, what }: {
  folded: boolean;
  onToggle: () => void;
  /** What the card is, for the hover text: "Minimize the Backlog Tasks List". */
  what: string;
}) {
  const tip = folded ? `Open ${what}` : `Minimize ${what}`;
  return (
    <button type="button" className="fold-button" onClick={onToggle} aria-expanded={!folded} title={tip} aria-label={tip}>
      {folded ? '▾' : '▴'}
    </button>
  );
}
