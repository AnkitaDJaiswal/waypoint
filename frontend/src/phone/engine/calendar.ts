import { monthOf, plusDays, weekdayOf, WEEKDAYS, type Day, type Month } from './dates';
import { RuleError } from './errors';

/** In plain words: week maths, the twin of Calendar.java. A week is a text like "2027-W03" and starts on Monday. */
export type Week = string;

const monday = (day: Day): Day => plusDays(day, -WEEKDAYS.indexOf(weekdayOf(day)));

/** "2027-W03" for any day in that week. A week belongs to the year its Thursday is in. */
export function weekOf(day: Day): Week {
  const thursday = plusDays(monday(day), 3);
  const dayOfYear = (Date.parse(thursday) - Date.parse(`${thursday.slice(0, 4)}-01-01`)) / 86_400_000;
  return `${thursday.slice(0, 4)}-W${String(Math.floor(dayOfYear / 7) + 1).padStart(2, '0')}`;
}

/** The Monday of a week. A badly written or impossible week is refused. */
export function mondayOf(week: Week | null | undefined): Day {
  const parts = /^(\d{4})-W(\d{2})$/.exec(week ?? '');
  if (!parts) throw new RuleError('Week must look like 2027-W03');
  const first = monday(`${parts[1]}-01-04`); // 4 January is always in week 1
  const day = plusDays(first, (Number(parts[2]) - 1) * 7);
  if (weekOf(day) !== week) throw new RuleError(`There is no week ${week}`);
  return day;
}

/** The month a week belongs to: the month of its Thursday. */
export const monthOfWeek = (week: Week): Month => monthOf(plusDays(mondayOf(week), 3));

export function parseMonth(text: string | null | undefined): Month {
  if (!text || !/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) throw new RuleError('Month must look like 2027-01');
  return text;
}
