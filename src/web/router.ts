/**
 * Minimal hash router. Routes:
 *   #/                         dashboard
 *   #/lesson/<lessonId>/<step> lesson flow (step = concept index; last step = check)
 *   #/concept/<conceptId>      a single concept page
 *   #/review                   daily review session
 *   #/cards                    free-browse flashcards
 */
import { useEffect, useState } from "react";

export type Route =
  | { page: "dashboard" }
  | { page: "lesson"; lessonId: string; step: number }
  | { page: "concept"; conceptId: string }
  | { page: "review" }
  | { page: "cards" }
  | { page: "not-found"; path: string };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return { page: "dashboard" };
  if (parts[0] === "lesson" && parts[1]) return { page: "lesson", lessonId: parts[1], step: Number(parts[2] ?? 0) || 0 };
  if (parts[0] === "concept" && parts[1]) return { page: "concept", conceptId: parts[1] };
  if (parts[0] === "review") return { page: "review" };
  if (parts[0] === "cards") return { page: "cards" };
  return { page: "not-found", path };
}

export const href = {
  dashboard: () => "#/",
  lesson: (lessonId: string, step = 0) => `#/lesson/${lessonId}/${step}`,
  concept: (conceptId: string) => `#/concept/${conceptId}`,
  review: () => "#/review",
  cards: () => "#/cards",
};

export function navigate(to: string) {
  window.location.hash = to.replace(/^#/, "");
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
