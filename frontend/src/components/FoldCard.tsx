import type { FormHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { foldAll, openCard, useOpenCard } from '../hooks/useOpenCard';
import { isTouch } from '../hooks/useTouchGrid';

type Props = HTMLAttributes<HTMLElement> & {
  /** Its name for the jump buttons. The card gets the page id "card-…". */
  id: string;
  title: string;
  /** A shorter title for the folded line, when the full one is too long for a phone. */
  shortTitle?: string;
  /** On the right of the title: "1 of 3 done". */
  count?: ReactNode;
  /** What the folded line says when there is no count, such as "None yet". */
  emptyCount?: string;
  /** The content draws its own title on the Mac (the health line, the stars), so don't add one there. */
  ownTitle?: boolean;
  onSubmit?: FormHTMLAttributes<HTMLFormElement>['onSubmit'];
};

/**
 * In plain words: a card of the Today page. On the Mac it is an ordinary, always open card. On the iPhone it is folded
 * to one line, its title and count (▸); a tap opens it (▾) and folds the others. Folding only hides the content, so half-typed text stays.
 */
export default function FoldCard({ id, title, shortTitle, count, emptyCount, ownTitle = false, onSubmit, className = '', children, ...rest }: Props) {
  const open = useOpenCard() === id;
  const Card = (onSubmit ? 'form' : 'div') as 'div';
  const card = { ...rest, className: `panel accent-blue ${className}`, onSubmit: onSubmit as never };

  if (!isTouch) {
    return (
      <Card {...card}>
        {!ownTitle && <h2 className="card-title">{title} {count && <span className="card-count">{count}</span>}</h2>}
        {children}
      </Card>
    );
  }
  return (
    <Card {...card} id={`card-${id}`}>
      <h2 className="fold-title">
        <button type="button" aria-expanded={open} title={`${open ? 'Fold' : 'Open'} ${title}`} onClick={() => (open ? foldAll() : openCard(id))}>
          <span>{open ? title : shortTitle ?? title}</span>
          <span className="card-count">{count || emptyCount}</span>
          <span className="fold-arrow" aria-hidden>{open ? '▾' : '▸'}</span>
        </button>
      </h2>
      <div hidden={!open}>{children}</div>
    </Card>
  );
}
