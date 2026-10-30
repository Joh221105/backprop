/**
 * Prompt rotation (PRD: Spaced repetition).
 *
 * Each review of a concept shows a different prompt: pick the prompt KIND
 * used least recently for this item, then the least recently used prompt of
 * that kind. Once the item's interval passes 7 days, typed recall and explain
 * prompts are favoured, because harder retrieval suits stronger memories.
 */
import type { PromptUse, ReviewItem } from "../../schema/progress.ts";
import type { Prompt } from "../content/lookup.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const HARD_RETRIEVAL_KINDS = new Set(["recall_term", "recall_definition", "explain"]);
/** Once the interval passes this many days, hard retrieval prompts get a head start. */
export const HARD_RETRIEVAL_AFTER_DAYS = 7;
/** How much "older" a hard-retrieval kind looks when favoured. */
const HARD_RETRIEVAL_BONUS_MS = 30 * DAY_MS;

export function choosePrompt(prompts: Prompt[], item: Pick<ReviewItem, "promptHistory" | "fsrsState">): Prompt | null {
  if (prompts.length === 0) return null;

  const lastUse = (match: (use: PromptUse) => boolean): number => {
    let latest = -Infinity; // never used counts as the oldest possible
    for (const use of item.promptHistory) {
      if (match(use)) latest = Math.max(latest, new Date(use.at).getTime());
    }
    return latest;
  };

  const favourHard = item.fsrsState.scheduledDays > HARD_RETRIEVAL_AFTER_DAYS;
  const kinds = [...new Set(prompts.map((p) => p.kind))];
  const kindScore = (kind: string) => {
    const last = lastUse((u) => u.promptKind === kind);
    return favourHard && HARD_RETRIEVAL_KINDS.has(kind) ? last - HARD_RETRIEVAL_BONUS_MS : last;
  };
  // Lowest score = least recently used; ties keep the content's order.
  const kind = kinds.reduce((best, k) => (kindScore(k) < kindScore(best) ? k : best));

  const ofKind = prompts.filter((p) => p.kind === kind);
  return ofKind.reduce((best, p) => (lastUse((u) => u.promptId === p.id) < lastUse((u) => u.promptId === best.id) ? p : best));
}

/** Keep the history short: only the most recent uses matter for rotation. */
export const PROMPT_HISTORY_LIMIT = 20;

export function addPromptUse(history: PromptUse[], use: PromptUse): PromptUse[] {
  return [...history, use].slice(-PROMPT_HISTORY_LIMIT);
}
