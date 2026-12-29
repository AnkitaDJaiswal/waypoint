// In plain words: small calendar helpers. Days are texts like "2027-01-31" and months "2027-01", so comparing
// them with < and > just works. Everything is worked out in UTC, so no time zone can shift a day.

export type Day = string;
export type Month = string;
/** A day and time without a zone, such as "2027-01-31T08:12:05". */
export type Moment = string;

export const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;
export type WeekdayName = (typeof WEEKDAYS)[number];

export function plusDays(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function plusMonths(month: Month, n: number): Month {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export const monthOf = (day: Day): Month => day.slice(0, 7);
export const firstDay = (month: Month): Day => `${month}-01`;
export const lastDay = (month: Month): Day => plusDays(firstDay(plusMonths(month, 1)), -1);

export function weekdayOf(day: Day): WeekdayName {
  return WEEKDAYS[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7];
}

/** Every day from one to the other, both included (empty when they are the wrong way round). */
export function daysBetween(from: Day, to: Day): Day[] {
  const days: Day[] = [];
  for (let d = from; d <= to; d = plusDays(d, 1)) days.push(d);
  return days;
}

/** The present moment on this phone's own clock and time zone. */
export function phoneNow(): Moment {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
}
