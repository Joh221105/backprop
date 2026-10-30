/**
 * App-wide state: the content bundle (read-only) and the progress snapshot
 * (refreshed after every write). Components read it with useApp().
 */
import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ContentBundle } from "../core/content/bundle.ts";
import { buildTermMatcher, type TermMatcher } from "../core/term-links.ts";
import type { AnswerInput, ProgressSnapshot } from "../server/service.ts";
import type { ReviewItem } from "../schema/progress.ts";
import { api } from "./api.ts";

export interface AppState {
  content: ContentBundle;
  progress: ProgressSnapshot;
  /** Review items by item id. */
  items: Map<string, ReviewItem>;
  /** Lesson ids the learner has completed. */
  completedLessons: Set<string>;
  matcher: TermMatcher;
  /** The server's notion of "now" (includes the dev clock offset). */
  now(): Date;
  answer(input: AnswerInput): Promise<ReviewItem | null>;
  completeLesson(lessonId: string, score: number): Promise<ReviewItem[]>;
  addToReviews(conceptId: string): Promise<void>;
  setClockOffset(days: number): Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp must be used inside <AppProvider>");
  return app;
}

export function AppProvider(props: { content: ContentBundle; initialProgress: ProgressSnapshot; children: ReactNode }) {
  const { content } = props;
  const [progress, setProgressState] = useState(props.initialProgress);
  // Difference between server time and browser time, so "now" follows the server (and the dev clock).
  const clockOffset = useRef(Date.parse(props.initialProgress.now) - Date.now());

  const setProgress = useCallback((next: ProgressSnapshot) => {
    clockOffset.current = Date.parse(next.now) - Date.now();
    setProgressState(next);
  }, []);

  const matcher = useMemo(() => buildTermMatcher(content), [content]);

  const value = useMemo<AppState>(
    () => ({
      content,
      progress,
      items: new Map(progress.reviewItems.map((i) => [i.itemId, i])),
      completedLessons: new Set(progress.lessons.map((l) => l.lessonId)),
      matcher,
      now: () => new Date(Date.now() + clockOffset.current),
      async answer(input) {
        const result = await api.answer(input);
        setProgress(result.progress);
        return result.item;
      },
      async completeLesson(lessonId, score) {
        const result = await api.completeLesson(lessonId, score);
        setProgress(result.progress);
        return result.created;
      },
      async addToReviews(conceptId) {
        const result = await api.addToReviews(conceptId);
        setProgress(result.progress);
      },
      async setClockOffset(days) {
        const result = await api.setClockOffset(days);
        setProgress(result.progress);
      },
    }),
    [content, progress, matcher, setProgress],
  );

  return <AppContext.Provider value={value}>{props.children}</AppContext.Provider>;
}
