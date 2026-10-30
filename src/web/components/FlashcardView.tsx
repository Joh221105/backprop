/**
 * A flashcard that flips between front and back. Space flips. The flip
 * animation is turned off for people who prefer reduced motion (CSS).
 */
import { useEffect } from "react";
import type { Flashcard } from "../../schema/content.ts";
import { href } from "../router.ts";
import { isTyping } from "./ChoiceQuestion.tsx";
import { Markdown } from "./Markdown.tsx";

const KIND_LABELS: Record<Flashcard["kind"], string> = {
  term_to_meaning: "Term → meaning",
  meaning_to_term: "Meaning → term",
  compare: "Compare",
  cloze: "Fill the gap",
};

interface Props {
  card: Flashcard;
  flipped: boolean;
  onFlip: () => void;
  keyboard?: boolean;
}

export function FlashcardView({ card, flipped, onFlip, keyboard = true }: Props) {
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        onFlip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, onFlip]);

  const conceptId = card.kind === "compare" ? card.pairIds[0] : card.conceptId;

  return (
    <div className="flashcard-wrap">
      <div className="card-kind">{KIND_LABELS[card.kind]}</div>
      {/* A div with role="button": a real <button> may not contain the block content of a card face. */}
      <div
        className={`flashcard${flipped ? " flipped" : ""}`}
        role="button"
        tabIndex={0}
        onClick={onFlip}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onFlip();
          }
        }}
        aria-pressed={flipped}
        aria-roledescription="flashcard"
      >
        <div className="flashcard-inner">
          <div className="flashcard-face front" aria-hidden={flipped}>
            <Markdown text={card.front} noLinks />
          </div>
          <div className="flashcard-face back" aria-hidden={!flipped}>
            <Markdown text={card.back} noLinks />
          </div>
        </div>
      </div>
      <div className="flashcard-actions">
        {!flipped ? (
          <span className="muted small">
            Press <kbd>Space</kbd> or click the card to flip.
          </span>
        ) : (
          <a href={href.concept(conceptId)} className="small">
            Open concept
          </a>
        )}
      </div>
    </div>
  );
}
