/** Thin fetch wrappers for the local API (src/server/api.ts). */
import type { ContentBundle } from "../core/content/bundle.ts";
import type { AnswerInput, NewTermInput, ProgressSnapshot } from "../server/service.ts";
import type { LessonProgress, ReviewItem, Settings, UserConcept } from "../schema/progress.ts";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data as T;
}

export const api = {
  content: () => request<ContentBundle>("GET", "/api/content"),
  progress: () => request<ProgressSnapshot>("GET", "/api/progress"),
  answer: (input: AnswerInput) =>
    request<{ item: ReviewItem | null; progress: ProgressSnapshot }>("POST", "/api/answers", input),
  completeLesson: (lessonId: string, score: number) =>
    request<{ progress: ProgressSnapshot; created: ReviewItem[]; lesson: LessonProgress }>(
      "POST",
      `/api/lessons/${lessonId}/complete`,
      { score },
    ),
  addToReviews: (conceptId: string) =>
    request<{ item: ReviewItem; progress: ProgressSnapshot }>("POST", `/api/reviews/${conceptId}`),
  updateSettings: (patch: Partial<Settings>) =>
    request<{ progress: ProgressSnapshot }>("PUT", "/api/settings", patch),
  setClockOffset: (offsetDays: number) =>
    request<{ progress: ProgressSnapshot }>("PUT", "/api/dev/clock", { offsetDays }),
  addTerm: (input: NewTermInput) =>
    request<{ concept: UserConcept; progress: ProgressSnapshot }>("POST", "/api/user-concepts", input),
  deleteTerm: (id: string) => request<{ progress: ProgressSnapshot }>("DELETE", `/api/user-concepts/${id}`),
  flag: (targetId: string, reason: string) =>
    request<{ progress: ProgressSnapshot }>("POST", "/api/flags", { targetId, reason }),
  setFlagResolved: (id: string, resolved: boolean) =>
    request<{ progress: ProgressSnapshot }>("PUT", `/api/flags/${id}`, { resolved }),
  importData: (data: unknown) => request<{ progress: ProgressSnapshot }>("POST", "/api/import", data),
  reset: (confirm: string) => request<{ progress: ProgressSnapshot }>("POST", "/api/reset", { confirm }),
  /** URL the browser downloads the export from. */
  exportUrl: "/api/export",
};
