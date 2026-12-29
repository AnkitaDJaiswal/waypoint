import { useEffect, useRef, useState } from 'react';
import { openCard } from '../hooks/useOpenCards';

export type JumpTarget = { id: string; name: string };

/** Where a card stops below the bar. A little more than the scroll-margin in phone.css, so the card counts as reached. */
const REACHED = 24;

/**
 * In plain words: the row of buttons above the Today page on the iPhone. A tap opens that card and scrolls to it. The
 * row stays in view while scrolling, and the button of the card you are looking at is blue.
 */
export default function JumpBar({ cards }: { cards: JumpTarget[] }) {
  const bar = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(cards[0].id);
  // After a tap the tapped button stays blue, also when its card is too near the end of the page to reach the top.
  const tapped = useRef(false);
  const ids = cards.map((c) => c.id).join();

  useEffect(() => {
    const follow = () => {
      if (tapped.current || !bar.current) return;
      const line = bar.current.getBoundingClientRect().bottom + REACHED;
      const passed = ids.split(',').filter((id) => (document.getElementById(`card-${id}`)?.getBoundingClientRect().top ?? Infinity) <= line);
      setCurrent(passed.at(-1) ?? ids.split(',')[0]);
    };
    const finger = () => { tapped.current = false; };
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('touchstart', finger, { passive: true });
    return () => {
      window.removeEventListener('scroll', follow);
      window.removeEventListener('touchstart', finger);
    };
  }, [ids]);

  // Slide the row sideways so the blue button is in view
  useEffect(() => {
    const button = bar.current?.querySelector<HTMLElement>('[aria-current]');
    if (button) bar.current!.scrollTo({ left: button.offsetLeft - (bar.current!.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' });
  }, [current]);

  const jump = (id: string) => {
    tapped.current = true;
    setCurrent(id);
    openCard(id);
    // Wait until the card is drawn open, so the page is long enough to scroll to it
    requestAnimationFrame(() => {
      if (id === cards[0].id) window.scrollTo({ top: 0, behavior: 'smooth' });
      else document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <nav className="jump-bar" ref={bar} aria-label="Cards on this page">
      {cards.map((c) => (
        <button key={c.id} type="button" title={`Go to ${c.name}`} aria-current={c.id === current || undefined} onClick={() => jump(c.id)}>{c.name}</button>
      ))}
    </nav>
  );
}
