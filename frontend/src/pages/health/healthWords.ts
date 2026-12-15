import type { HealthItem, Weekday } from '../../api';

/**
 * In plain words: the names and icons of each Today's Health item, kept in one place so the line, the Edit
 * window and the Targets window always use the same words (Title Case, as agreed).
 */
export const HEALTH: Record<HealthItem, { icon: string; label: string }> = {
  WATER: { icon: '💧', label: 'Water' },
  WAKE: { icon: '⏰', label: 'Wake-Up Time' },
  SLEEP: { icon: '🌙', label: 'Sleep Time' },
  CALORIES: { icon: '🍽️', label: 'Total Calories' },
  PROTEIN: { icon: '🥚', label: 'Protein Intake' },
  STEPS: { icon: '👣', label: 'Total Steps Count' },
  WEIGHT: { icon: '⚖️', label: 'Weight' },
};

export const HEALTH_ITEMS = Object.keys(HEALTH) as HealthItem[];

export const WEEKDAYS: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** "SATURDAY" → "Saturday". */
export const weekdayName = (d: Weekday) => d.charAt(0) + d.slice(1).toLowerCase();

/** "06:40" → "6:40 am", "23:10" → "11:10 pm". */
export function clock12(time: string | null): string {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`;
}

/** 8230 → "8,230". */
export const thousands = (n: number) => n.toLocaleString('en-IN');
