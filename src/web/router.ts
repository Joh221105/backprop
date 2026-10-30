/**
 * Minimal hash router. Routes:
 *   #/                         dashboard
 *   #/lesson/<lessonId>/<step> lesson flow (step = concept index; last step = check)
 *   #/concept/<conceptId>      a single concept page
 *   #/review                   daily review session
 *   #/cards                    free-browse flashcards
 *   #/search?q=<query>         glossary search and A to Z index
 *   #/add                      add a term
 *   #/terms                    learner-added terms and "needs authoring"
 *   #/flagged                  flagged content
 *   #/settings                 settings and data (export, import, reset)
 */
import { useEffect, useState } from "react";

export type Route =
  | { page: "dashboard" }
  | { page: "lesson"; lessonId: string; step: number }
  | { page: "concept"; conceptId: string }
  | { page: "review" }
  | { page: "cards" }
  | { page: "search"; query: string }
  | { page: "add" }
  | { page: "terms" }
  | { page: "flagged" }
  | { page: "settings" }
  | { page: "not-found"; path: string };

export function parseHash(hash: string): Route {
  const [rawPath, queryString = ""] = (hash.replace(/^#/, "") || "/").split("?");
  const path = rawPath || "/";
  const query = new URLSearchParams(queryString);
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return { page: "dashboard" };
  if (parts[0] === "lesson" && parts[1]) return { page: "lesson", lessonId: parts[1], step: Number(parts[2] ?? 0) || 0 };
  if (parts[0] === "concept" && parts[1]) return { page: "concept", conceptId: parts[1] };
  if (parts[0] === "review") return { page: "review" };
  if (parts[0] === "cards") return { page: "cards" };
  if (parts[0] === "search") return { page: "search", query: query.get("q") ?? "" };
  if (parts[0] === "add") return { page: "add" };
  if (parts[0] === "terms") return { page: "terms" };
  if (parts[0] === "flagged") return { page: "flagged" };
  if (parts[0] === "settings") return { page: "settings" };
  return { page: "not-found", path };
}

export const href = {
  dashboard: () => "#/",
  lesson: (lessonId: string, step = 0) => `#/lesson/${lessonId}/${step}`,
  concept: (conceptId: string) => `#/concept/${conceptId}`,
  review: () => "#/review",
  cards: () => "#/cards",
  search: (q = "") => (q ? `#/search?q=${encodeURIComponent(q)}` : "#/search"),
  add: () => "#/add",
  terms: () => "#/terms",
  flagged: () => "#/flagged",
  settings: () => "#/settings",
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
