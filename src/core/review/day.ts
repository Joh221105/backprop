/**
 * Study-day boundaries. A study day starts at 4:00 local time rather than
 * midnight, so a late-night session still counts as "today".
 */

export const DAY_START_HOUR = 4;

/** The start of the study day containing `now`, in local time. */
export function startOfStudyDay(now: Date, dayStartHour = DAY_START_HOUR): Date {
  const start = new Date(now);
  start.setHours(dayStartHour, 0, 0, 0);
  if (start.getTime() > now.getTime()) start.setDate(start.getDate() - 1);
  return start;
}

/** The start of the next study day after `now`. */
export function startOfNextStudyDay(now: Date, dayStartHour = DAY_START_HOUR): Date {
  const next = startOfStudyDay(now, dayStartHour);
  next.setDate(next.getDate() + 1);
  return next;
}

/** The study day a moment belongs to, as a local YYYY-MM-DD key (the day it started). */
export function studyDayKey(when: Date, dayStartHour = DAY_START_HOUR): string {
  const start = startOfStudyDay(when, dayStartHour);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
}

/** Count events per study day: { "2026-11-02": 14, ... }. */
export function countByStudyDay(times: Iterable<string | Date>, dayStartHour = DAY_START_HOUR): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of times) {
    const key = studyDayKey(new Date(t), dayStartHour);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
