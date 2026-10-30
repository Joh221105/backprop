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
