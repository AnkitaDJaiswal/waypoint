import { useEffect, useRef, useState } from 'react';

/**
 * In plain words: the small "wow" moments of My Health, kept in one place: numbers that count up, and a burst
 * of confetti. Both do nothing when the computer asks for reduced motion (accessibility setting).
 */

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** A number that counts up from its last value to the new one in about 0.7 s. */
export function useCountUp(target: number | null | undefined, decimals = 0): string {
  const [shown, setShown] = useState(target ?? 0);
  const from = useRef(0);
  useEffect(() => {
    if (target === null || target === undefined) return;
    if (reducedMotion()) {
      setShown(target);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 700);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(begin + (target - begin) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
      else from.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  if (target === null || target === undefined) return '–';
  return shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function CountUp({ value, decimals = 0 }: { value: number | null | undefined; decimals?: number }) {
  return <>{useCountUp(value, decimals)}</>;
}

const COLOURS = ['#16a34a', '#0d9488', '#3b6fd8', '#38bdf8', '#f5b301'];

/** A short burst of confetti from a point on the screen (or the middle). */
export function confetti(x = window.innerWidth / 2, y = window.innerHeight / 3, count = 60) {
  if (reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 180;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = COLOURS[i % COLOURS.length];
    p.style.setProperty('--dx', `${Math.cos(angle) * speed}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * speed - 120}px`);
    p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    layer.appendChild(p);
  }
  setTimeout(() => layer.remove(), 1400);
}
