import { expect, it } from 'vitest';
import { openingWindow, stepWindow } from '../../pages/routines/dayWindow';

// In plain words: the upright iPhone shows seven days of the month at a time, ending today, and never leaves the month.
const month = (days: number) => Array.from({ length: days }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);

it('opens on the seven days that end today', () => {
  expect(openingWindow(month(31), '2026-12-29')).toBe(22); // 23 to 29
  expect(openingWindow(month(31), '2026-12-03')).toBe(0); // early in the month: 1 to 7
  expect(openingWindow(month(31), '2027-01-15')).toBe(0); // another month: from the 1st
});

it('steps by a week and stops at the ends of the month', () => {
  expect(stepWindow(22, 1, 31)).toBe(24); // 25 to 31
  expect(stepWindow(22, -1, 31)).toBe(15);
  expect(stepWindow(3, -1, 31)).toBe(0);
  expect(stepWindow(21, 1, 28)).toBe(21); // February: 22 to 28
});
