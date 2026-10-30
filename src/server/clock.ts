/**
 * The app's clock. In development it can be shifted forward ("time travel")
 * to see reviews come due without waiting days. Production never shifts.
 */
export interface Clock {
  now(): Date;
  offsetDays(): number;
  setOffsetDays(days: number): void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createClock(initialOffsetDays = 0, base: () => number = Date.now): Clock {
  let offset = initialOffsetDays;
  return {
    now: () => new Date(base() + offset * DAY_MS),
    offsetDays: () => offset,
    setOffsetDays(days) {
      if (!Number.isFinite(days) || days < 0) throw new RangeError("offsetDays must be a number >= 0");
      offset = days;
    },
  };
}
