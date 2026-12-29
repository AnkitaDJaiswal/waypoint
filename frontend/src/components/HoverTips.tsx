import { useEffect, useState } from 'react';
import { isTouch } from '../hooks/useTouchGrid';

type Tip = { text: string; x: number; y: number; below: boolean };

/** The words a small control should show on hover: data-tip, then title, then aria-label for icon-only controls. */
function tipFor(el: HTMLElement): string | null {
  const tip = el.dataset.tip;
  if (tip) return tip;
  const title = el.getAttribute('title');
  if (title) {
    // Use our tooltip instead of the browser's slow one
    el.dataset.tip = title;
    el.removeAttribute('title');
    return title;
  }
  const label = el.getAttribute('aria-label');
  const visible = (el.textContent ?? '').replace(/\s+/g, '');
  const iconOnly = !/[A-Za-z]{3,}/.test(visible);
  if (label && iconOnly) return label;
  return null;
}

/** Things to read rather than to press: with a finger, tapping one shows its words. */
const READABLE = '[data-tip][tabindex], .health-chip, .streak, .app-streak';

/** One app-wide tooltip: hover any small icon button to see what it does. */
export default function HoverTips() {
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let current: HTMLElement | null = null;
    const over = (e: MouseEvent) => {
      if (isTouch) return;
      show((e.target as HTMLElement).closest<HTMLElement>('[data-tip], [title], button[aria-label], a[aria-label], input[type=checkbox][aria-label], [role=radio][aria-label], .streak, .app-streak'));
    };
    const tap = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (isTouch && !target.closest('button')) show(target.closest<HTMLElement>(READABLE));
    };
    const show = (el: HTMLElement | null) => {
      if (el === current) return;
      current = el;
      window.clearTimeout(timer);
      setTip(null);
      if (!el) return;
      const text = tipFor(el);
      if (!text) return;
      timer = window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        const below = r.top < 48;
        // Keep the whole tooltip on screen near the window edges
        const half = Math.min(160, text.length * 3.4 + 10);
        const x = Math.max(half + 6, Math.min(window.innerWidth - half - 6, r.left + r.width / 2));
        setTip({ text, x, y: below ? r.bottom + 8 : r.top - 8, below });
      }, 250);
    };
    const hide = () => { window.clearTimeout(timer); current = null; setTip(null); };
    document.addEventListener('mouseover', over);
    document.addEventListener('mousedown', hide);
    document.addEventListener('click', tap);
    window.addEventListener('scroll', hide, true);
    return () => {
      document.removeEventListener('mouseover', over);
      document.removeEventListener('mousedown', hide);
      document.removeEventListener('click', tap);
      window.removeEventListener('scroll', hide, true);
    };
  }, []);

  if (!tip) return null;
  return (
    <div className={`hover-tip ${tip.below ? 'below' : ''}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}
