import { useEffect, useRef } from 'react';
import { openCard, useOpenCard } from '../hooks/useOpenCard';

export type JumpTarget = { id: string; name: string };

/**
 * In plain words: the row of buttons above the Today page on the iPhone. A tap opens that card, folds the others and
 * scrolls to it. The row stays in view while scrolling, and the button of the open card is blue.
 */
export default function JumpBar({ cards }: { cards: JumpTarget[] }) {
  const bar = useRef<HTMLElement>(null);
  const open = useOpenCard();

  // Slide the row sideways so the blue button is in view
  useEffect(() => {
    const button = bar.current?.querySelector<HTMLElement>('[aria-current]');
    if (button) bar.current!.scrollTo({ left: button.offsetLeft - (bar.current!.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' });
  }, [open]);

  return (
    <nav className="jump-bar" ref={bar} aria-label="Cards on this page">
      {cards.map((c) => (
        <button key={c.id} type="button" title={`Go to ${c.name}`} aria-current={c.id === open || undefined} onClick={() => openCard(c.id)}>{c.name}</button>
      ))}
    </nav>
  );
}
