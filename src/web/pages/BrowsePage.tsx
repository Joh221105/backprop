/**
 * Free-browse flashcards (PRD: Flashcards). A shuffled deck with filters.
 * Browsing has no effect on the schedule unless the learner rates a card of
 * a concept that is already in reviews. Unlearned concepts can be added.
 *
 * Keyboard: Space flips, Left/Right move, 1-4 rate.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Flashcard } from "../../schema/content.ts";
import type { Rating } from "../../schema/progress.ts";
import { comparePairId } from "../../core/content/lookup.ts";
import { seededRandom, shuffle } from "../../core/review/lesson-check.ts";
import { RATING_LABELS } from "../../core/review/rating.ts";
import { conceptStatus, type ConceptStatus, isWeak } from "../../core/srs/labels.ts";
import { isTyping } from "../components/ChoiceQuestion.tsx";
import { FlagButton } from "../components/FlagButton.tsx";
import { FlashcardView } from "../components/FlashcardView.tsx";
import { RatingButtons } from "../components/RatingButtons.tsx";
import { STATUS_LABELS } from "../components/Sidebar.tsx";
import { useApp } from "../state.tsx";

type StatusFilter = ConceptStatus | "weak" | "all";

interface Filters {
  part: string;
  module: string;
  source: "all" | "notes" | "added" | "user-added";
  status: StatusFilter;
  kind: "all" | Flashcard["kind"];
  shuffle: boolean;
}

const DEFAULT_FILTERS: Filters = { part: "all", module: "all", source: "all", status: "all", kind: "all", shuffle: true };

export function BrowsePage() {
  const app = useApp();
  const { content, items } = app;
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [seed, setSeed] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map());
  const [seen, setSeen] = useState<Set<string>>(new Set());

  const cardConcept = (card: Flashcard) => (card.kind === "compare" ? card.pairIds[0] : card.conceptId);
  const cardItemId = (card: Flashcard) => (card.kind === "compare" ? comparePairId(card.pairIds[0], card.pairIds[1]) : card.conceptId);

  const deck = useMemo(() => {
    const matches = content.flashcards.filter((card) => {
      const concept = content.concepts[cardConcept(card)];
      if (!concept) return false;
      if (filters.part !== "all" && concept.partId !== filters.part) return false;
      if (filters.module !== "all" && concept.moduleId !== filters.module) return false;
      if (filters.source !== "all" && concept.source !== filters.source) return false;
      if (filters.kind !== "all" && card.kind !== filters.kind) return false;
      if (filters.status !== "all") {
        const item = items.get(cardItemId(card));
        if (filters.status === "weak") return !!item && isWeak(item.fsrsState);
        if (conceptStatus(item) !== filters.status) return false;
      }
      return true;
    });
    return filters.shuffle ? shuffle(matches, seededRandom(seed)) : matches;
    // Status filtering reads progress, but the deck should not reshuffle after every rating.
  }, [content, filters, seed]);

  const card = deck[Math.min(index, deck.length - 1)];

  useEffect(() => {
    if (card) setSeen((s) => (s.has(card.id) ? s : new Set(s).add(card.id)));
  }, [card]);

  const go = useCallback(
    (delta: number) => {
      if (deck.length === 0) return;
      setIndex((i) => (i + delta + deck.length) % deck.length);
      setFlipped(false);
    },
    [deck.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const flip = useCallback(() => setFlipped((f) => !f), []);

  const rate = useCallback(
    async (rating: Rating) => {
      if (!card) return;
      setRatings((m) => new Map(m).set(card.id, rating));
      // Recorded either way; it only changes the schedule if the item is already in reviews.
      await app.answer({
        promptId: card.id,
        conceptId: cardConcept(card),
        itemId: cardItemId(card),
        context: "browse",
        response: { flipped: true },
        autoResult: "self-graded",
        rating,
      });
      go(1);
    },
    [app, card, go],
  );

  const update = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setIndex(0);
    setFlipped(false);
  };

  const scheduled = card ? items.has(cardItemId(card)) : false;
  const weakest = [...ratings].filter(([, r]) => r === "again" || r === "hard");

  return (
    <div className="page browse">
      <h1>Flashcards</h1>
      <form className="filters" aria-label="Filter cards" onSubmit={(e) => e.preventDefault()}>
        <Select label="Part" value={filters.part} onChange={(part) => update({ part, module: "all" })}
          options={[["all", "All parts"], ...content.parts.map((p): [string, string] => [p.id, p.title])]} />
        <Select label="Module" value={filters.module} onChange={(module) => update({ module })}
          options={[
            ["all", "All modules"],
            ...content.modules
              .filter((m) => m.lessonIds.length > 0 && (filters.part === "all" || m.partId === filters.part))
              .map((m): [string, string] => [m.id, `${m.order}. ${m.title}`]),
          ]} />
        <Select label="Source" value={filters.source} onChange={(source) => update({ source: source as Filters["source"] })}
          options={[["all", "Any source"], ["notes", "Your notes"], ["added", "Added"], ["user-added", "Your terms"]]} />
        <Select label="Status" value={filters.status} onChange={(status) => update({ status: status as StatusFilter })}
          options={[["all", "Any status"], ...(Object.keys(STATUS_LABELS) as ConceptStatus[]).map((s): [string, string] => [s, STATUS_LABELS[s]]), ["weak", "Weak"]]} />
        <Select label="Card kind" value={filters.kind} onChange={(kind) => update({ kind: kind as Filters["kind"] })}
          options={[["all", "Any kind"], ["term_to_meaning", "Term → meaning"], ["meaning_to_term", "Meaning → term"], ["compare", "Compare"], ["cloze", "Fill the gap"]]} />
        <label className="check">
          <input type="checkbox" checked={filters.shuffle} onChange={(e) => update({ shuffle: e.target.checked })} /> Shuffle
        </label>
        {filters.shuffle && (
          <button type="button" className="button small-button" onClick={() => { setSeed(Date.now()); setIndex(0); setFlipped(false); }}>
            Reshuffle
          </button>
        )}
      </form>

      {!card ? (
        <p>No cards match these filters.</p>
      ) : (
        <>
          <p className="muted small" aria-live="polite">
            Card {Math.min(index, deck.length - 1) + 1} of {deck.length}
          </p>
          <FlashcardView key={card.id} card={card} flipped={flipped} onFlip={flip} />
          <div className="browse-nav">
            <button className="button" onClick={() => go(-1)} aria-keyshortcuts="ArrowLeft">← Previous</button>
            <button className="button" onClick={() => go(1)} aria-keyshortcuts="ArrowRight">Next →</button>
          </div>
          {flipped && (
            <div className="browse-rate">
              <RatingButtons onRate={rate} />
              <FlagButton targetId={card.id} />
              {!scheduled && (
                <p className="muted small">
                  This {card.kind === "compare" ? "pair" : "concept"} isn't in your reviews, so ratings here won't schedule it.{" "}
                  {card.kind !== "compare" && (
                    <button className="link-button" onClick={() => app.addToReviews(cardConcept(card))}>
                      Add to reviews
                    </button>
                  )}
                </p>
              )}
            </div>
          )}
        </>
      )}

      <section className="summary" aria-labelledby="browse-summary">
        <h2 id="browse-summary">This session</h2>
        <p>
          Cards seen: <strong>{seen.size}</strong> · Ratings given: <strong>{ratings.size}</strong>
        </p>
        {weakest.length > 0 && (
          <>
            <h3>Weakest cards</h3>
            <ul>
              {weakest.map(([id, r]) => {
                const c = content.flashcards.find((f) => f.id === id)!;
                return (
                  <li key={id}>
                    {content.concepts[cardConcept(c)]?.term} <span className="muted small">({RATING_LABELS[r]})</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function Select(props: { label: string; value: string; onChange: (v: string) => void; options: Array<[string, string]> }) {
  return (
    <label className="select">
      <span>{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
