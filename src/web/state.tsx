/**
 * App-wide state: the content bundle (read-only) and the progress snapshot
 * (refreshed after every write). Components read it with useApp().
 */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ContentBundle } from "../core/content/bundle.ts";
import { withUserConcepts } from "../core/content/user-concepts.ts";
import { buildTermMatcher, type TermMatcher } from "../core/term-links.ts";
import type { AnswerInput, NewTermInput, ProgressSnapshot } from "../server/service.ts";
import type { ReviewItem, Settings, UserConcept } from "../schema/progress.ts";
import { api } from "./api.ts";

export interface AppState {
  /** Content plus the learner's own added concepts. */
  content: ContentBundle;
  /** Content from content/ only. */
  baseContent: ContentBundle;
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
  addTerm(input: NewTermInput): Promise<UserConcept>;
  deleteTerm(id: string): Promise<void>;
  flag(targetId: string, reason: string): Promise<void>;
  setFlagResolved(id: string, resolved: boolean): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  importData(data: unknown): Promise<void>;
  reset(confirm: string): Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp must be used inside <AppProvider>");
  return app;
}

export function AppProvider(props: { content: ContentBundle; initialProgress: ProgressSnapshot; children: ReactNode }) {
  const baseContent = props.content;
  const [progress, setProgressState] = useState(props.initialProgress);
  // Difference between server time and browser time, so "now" follows the server (and the dev clock).
  const clockOffset = useRef(Date.parse(props.initialProgress.now) - Date.now());

  const setProgress = useCallback((next: ProgressSnapshot) => {
    clockOffset.current = Date.parse(next.now) - Date.now();
    setProgressState(next);
  }, []);

  // Learner-added concepts are merged in; term auto-linking uses only real content,
  // so a learner's duplicate term never makes a real term ambiguous.
  const content = useMemo(() => withUserConcepts(baseContent, progress.userConcepts), [baseContent, progress.userConcepts]);
  const matcher = useMemo(() => buildTermMatcher(baseContent), [baseContent]);

  // Apply theme and font size from settings to the whole page.
  const { theme, fontScale } = progress.settings;
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    root.style.fontSize = `${fontScale * 100}%`;
  }, [theme, fontScale]);

  const value = useMemo<AppState>(
    () => ({
      content,
      baseContent,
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
      async addTerm(input) {
        const result = await api.addTerm(input);
        setProgress(result.progress);
        return result.concept;
      },
      async deleteTerm(id) {
        setProgress((await api.deleteTerm(id)).progress);
      },
      async flag(targetId, reason) {
        setProgress((await api.flag(targetId, reason)).progress);
      },
      async setFlagResolved(id, resolved) {
        setProgress((await api.setFlagResolved(id, resolved)).progress);
      },
      async updateSettings(patch) {
        setProgress((await api.updateSettings(patch)).progress);
      },
      async importData(data) {
        setProgress((await api.importData(data)).progress);
      },
      async reset(confirm) {
        setProgress((await api.reset(confirm)).progress);
      },
    }),
    [content, baseContent, progress, matcher, setProgress],
  );

  return <AppContext.Provider value={value}>{props.children}</AppContext.Provider>;
}
