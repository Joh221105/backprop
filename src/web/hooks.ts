/** Hooks that derive views of progress from the app state. */
import { useEffect, useMemo, useState } from "react";
import { isReviewable, lessonOfItem } from "../core/content/lookup.ts";
import { buildDailyQueue, type QueueResult } from "../core/review/queue.ts";
import { useApp } from "./state.tsx";

/** Today's review queue, recomputed whenever progress changes. */
export function useDailyQueue(): QueueResult {
  const { content, progress, now } = useApp();
  const tick = useTick();
  return useMemo(
    () =>
      buildDailyQueue({
        // Skip items whose concept was removed from content (their progress is kept).
        items: progress.reviewItems.filter((i) => isReviewable(content, i.itemId)),
        now: now(),
        newPerDay: progress.settings.newPerDay,
        reviewsPerDay: progress.settings.reviewsPerDay,
        newDoneToday: progress.today.newDone,
        reviewsDoneToday: progress.today.reviewsDone,
        lessonOf: (itemId) => lessonOfItem(content, itemId),
      }),
    // Recompute when progress changes, and every so often so items that come due
    // while the page is open (e.g. a 10-minute learning step) appear.
    [content, progress, tick],
  );
}

const TICK_MS = 30_000;

/** A counter that increases every 30 seconds while the component is mounted. */
function useTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return tick;
}

/** Human-friendly "in 3 days" / "in 10 minutes" from now to a date. */
export function formatFromNow(iso: string, now: Date): string {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return "now";
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  if (days < 60) return `in ${days} day${days === 1 ? "" : "s"}`;
  const months = Math.round(days / 30);
  return `in about ${months} month${months === 1 ? "" : "s"}`;
}
