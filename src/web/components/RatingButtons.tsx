/**
 * Again / Hard / Good / Easy. Keys 1-4 rate. A suggested rating (from
 * automatic grading) is highlighted, but the learner can pick any.
 */
import { useEffect } from "react";
import { RATING_LABELS, RATINGS } from "../../core/review/rating.ts";
import type { Rating } from "../../schema/progress.ts";
import { isTyping } from "./ChoiceQuestion.tsx";

interface Props {
  onRate: (rating: Rating) => void;
  suggested?: Rating;
  disabled?: boolean;
  /** Listen for keys 1-4. */
  keyboard?: boolean;
}

const HINTS: Record<Rating, string> = {
  again: "Forgot",
  hard: "Barely",
  good: "Recalled",
  easy: "Instantly",
};

export function RatingButtons({ onRate, suggested, disabled = false, keyboard = true }: Props) {
  useEffect(() => {
    if (!keyboard || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const index = ["1", "2", "3", "4"].indexOf(e.key);
      if (index >= 0) {
        e.preventDefault();
        onRate(RATINGS[index]!);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, disabled, onRate]);

  return (
    <div className="ratings" role="group" aria-label="Rate how well you remembered">
      {RATINGS.map((rating, i) => (
        <button
          key={rating}
          className={`button rating rating-${rating}${suggested === rating ? " suggested" : ""}`}
          onClick={() => onRate(rating)}
          disabled={disabled}
          aria-describedby={suggested === rating ? "suggested-note" : undefined}
        >
          <span className="rating-label">{RATING_LABELS[rating]}</span>
          <span className="rating-hint">{HINTS[rating]}</span>
          <kbd>{i + 1}</kbd>
        </button>
      ))}
      {suggested && (
        <p id="suggested-note" className="muted small">
          Suggested: <strong>{RATING_LABELS[suggested]}</strong>. You can pick a different rating.
        </p>
      )}
    </div>
  );
}
