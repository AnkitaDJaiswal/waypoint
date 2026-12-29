import { expect, it } from 'vitest';
import { foldAll, getOpenCard, openCard } from '../../hooks/useOpenCard';

// In plain words: Today opens on the Top 3, and only one card is ever open.
it('keeps only the chosen card open', () => {
  expect(getOpenCard()).toBe('top');
  openCard('health');
  openCard('dump');
  expect(getOpenCard()).toBe('dump');
  foldAll();
  expect(getOpenCard()).toBeNull();
});
