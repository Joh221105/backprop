/**
 * Daily review session (PRD: Daily review session).
 * Shows one due item at a time with a rotated prompt (flashcard or question).
 * Flashcards: flip, then rate. Questions: answer, see why, then confirm or
 * override the suggested rating. After each rating the learner sees when the
 * item comes back, so growing intervals are visible.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import type { Rating, ReviewItem } from "../../schema/progress.ts";
import { parseComparePairId, type Prompt, promptsForItem } from "../../core/content/lookup.ts";
import { choosePrompt } from "../../core/review/prompts.ts";
import { RATING_LABELS } from "../../core/review/rating.ts";
import { FlagButton } from "../components/FlagButton.tsx";
import { FlashcardView } from "../components/FlashcardView.tsx";
import { QuestionView, type QuestionOutcome } from "../components/QuestionView.tsx";
import { RatingButtons } from "../components/RatingButtons.tsx";
import { formatFromNow, useDailyQueue } from "../hooks.ts";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

interface Done {
  itemId: string;
  rating: Rating;
  nextDue: string | null;
}

export function ReviewPage() {
  const app = useApp();
  const { content, items } = app;
  const { queue, nextDueAt, heldBack } = useDailyQueue();
  const [done, setDone] = useState<Done[]>([]);
  // The item on screen stays put until it is rated, even if the queue reorders meanwhile.
  const pinned = useRef<{ itemId: string; at: number } | null>(null);
  if (!pinned.current || pinned.current.at !== done.length || !items.has(pinned.current.itemId)) {
    pinned.current = queue[0] ? { itemId: queue[0], at: done.length } : null;
  }
  const itemId = pinned.current?.itemId;
  const item = itemId ? items.get(itemId) : undefined;

  // Choose the prompt once per item visit (keyed by how many reviews are done).
  const prompt = useMemo(
    () => (item ? choosePrompt(promptsForItem(content, item.itemId), item) : null),
    [item?.itemId, done.length],
  );

  const last = done[done.length - 1];

  if (!item || !prompt) {
    return (
      <div className="page review">
        <h1>Reviews</h1>
        {done.length > 0 ? <SessionSummary done={done} /> : <p>Nothing is due right now.</p>}
        {nextDueAt && <p className="muted">Next review is due {formatFromNow(nextDueAt, app.now())}.</p>}
        {heldBack > 0 && <p className="muted">{heldBack} more are held back by your daily limits.</p>}
        {item && !prompt && <p className="callout warning">An item has no prompts to show: {item.itemId}.</p>}
        <a className="button" href={href.dashboard()}>
          Back to home
        </a>
      </div>
    );
  }

  return (
    <div className="page review">
      <header className="review-header">
        <h1>Reviews</h1>
        <p className="muted small" aria-live="polite">
          {queue.length} left · {done.length} done
          {last && (
            <>
              {" "}
              · last: {RATING_LABELS[last.rating]}
              {last.nextDue && <>, back {formatFromNow(last.nextDue, app.now())}</>}
            </>
          )}
        </p>
      </header>
      <ReviewCard
        key={`${item.itemId}-${done.length}`}
        item={item}
        prompt={prompt}
        onRated={(rating, updated) => setDone((d) => [...d, { itemId: item.itemId, rating, nextDue: updated?.due ?? null }])}
      />
    </div>
  );
}

function ReviewCard({
  item,
  prompt,
  onRated,
}: {
  item: ReviewItem;
  prompt: Prompt;
  onRated: (rating: Rating, updated: ReviewItem | null) => void;
}) {
  const app = useApp();
  const [flipped, setFlipped] = useState(false);
  const [outcome, setOutcome] = useState<QuestionOutcome | null>(null);
  const [saving, setSaving] = useState(false);
  const pair = parseComparePairId(item.itemId);
  // The attempt is about the item's concept (a question may also mention others).
  const conceptId = pair ? pair[0] : item.itemId;
  const flip = useCallback(() => setFlipped((f) => !f), []);

  const rate = useCallback(
    async (rating: Rating) => {
      if (saving) return;
      setSaving(true);
      try {
        const updated = await app.answer({
          promptId: prompt.id,
          conceptId,
          itemId: item.itemId,
          context: "review",
          response: outcome?.response ?? { flipped: true },
          autoResult: outcome?.autoResult ?? "self-graded",
          rating,
        });
        onRated(rating, updated);
      } finally {
        setSaving(false);
      }
    },
    [app, prompt, conceptId, item.itemId, outcome, onRated, saving],
  );

  const term = app.content.concepts[conceptId]?.term;

  return (
    <section className="review-card" aria-label={pair ? "Compare pair" : `Review: ${term ?? conceptId}`}>
      {prompt.source === "flashcard" ? (
        <>
          <FlashcardView card={prompt.card} flipped={flipped} onFlip={flip} />
          {flipped && (
            <>
              <RatingButtons onRate={rate} disabled={saving} />
              <FlagButton targetId={prompt.id} />
            </>
          )}
        </>
      ) : (
        <>
          <QuestionView question={prompt.question} onDone={setOutcome} />
          {outcome && (
            <>
              <p className="muted small">
                About <a href={href.concept(conceptId)}>{term}</a>
              </p>
              <RatingButtons onRate={rate} suggested={outcome.suggested ?? undefined} disabled={saving} />
            </>
          )}
        </>
      )}
    </section>
  );
}

function SessionSummary({ done }: { done: Done[] }) {
  const counts = { again: 0, hard: 0, good: 0, easy: 0 } as Record<Rating, number>;
  for (const d of done) counts[d.rating]++;
  return (
    <div className="summary">
      <h2>Session complete</h2>
      <p>
        You reviewed <strong>{done.length}</strong> item{done.length === 1 ? "" : "s"}.
      </p>
      <ul className="inline-list">
        {(Object.keys(counts) as Rating[]).map((r) => (
          <li key={r}>
            {RATING_LABELS[r]}: {counts[r]}
          </li>
        ))}
      </ul>
    </div>
  );
}
