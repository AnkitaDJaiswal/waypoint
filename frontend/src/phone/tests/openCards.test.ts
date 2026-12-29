import { expect, it } from 'vitest';
import { foldCard, isCardOpen, openCard } from '../../hooks/useOpenCards';

// In plain words: Today's cards start folded, and opening or folding one leaves the others alone.
it('opens and folds one card at a time', () => {
  expect(isCardOpen('health')).toBe(false);
  openCard('health');
  openCard('dump');
  foldCard('health');
  expect(isCardOpen('health')).toBe(false);
  expect(isCardOpen('dump')).toBe(true);
});
