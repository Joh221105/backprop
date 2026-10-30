/**
 * A multiple-choice or scenario question. The learner picks an option and
 * commits ("Check") before any feedback appears; then every option shows its
 * own explanation (PRD: Rules for all types).
 *
 * Keyboard: 1-4 or A-D pick an option, Enter checks.
 */
import { useEffect, useState } from "react";
import type { Question } from "../../schema/content.ts";
import { Markdown } from "./Markdown.tsx";

type ChoiceQ = Extract<Question, { type: "mcq" | "scenario" }>;

export interface ChoiceResult {
  chosenIndex: number;
  correct: boolean;
}

interface Props {
  question: ChoiceQ;
  /** Called once, when the learner commits an answer. */
  onCommit: (result: ChoiceResult) => void;
  /** Listen for number/letter keys (only one question on screen should). */
  keyboard?: boolean;
  /** Concept id(s) whose own term should not be auto-linked. */
  skipLinks?: string[];
}

const LETTERS = ["A", "B", "C", "D"];

export function ChoiceQuestion({ question, onCommit, keyboard = true, skipLinks }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [committed, setCommitted] = useState(false);

  const commit = () => {
    if (selected === null || committed) return;
    setCommitted(true);
    onCommit({ chosenIndex: selected, correct: selected === question.correctIndex });
  };

  useEffect(() => {
    if (!keyboard || committed) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const key = e.key.toUpperCase();
      const index = "1234".includes(key) ? Number(key) - 1 : LETTERS.indexOf(key);
      if (index >= 0 && index < question.options.length) {
        e.preventDefault();
        setSelected(index);
      } else if (e.key === "Enter" && selected !== null) {
        e.preventDefault();
        commit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="question">
      {question.type === "scenario" && <div className="question-kind">Scenario</div>}
      <div className="question-prompt">
        <Markdown text={question.prompt} skip={skipLinks} noLinks />
      </div>
      <fieldset className="options" disabled={committed}>
        <legend className="sr-only">Choose one answer</legend>
        {question.options.map((option, i) => {
          const state = !committed
            ? selected === i
              ? "selected"
              : ""
            : i === question.correctIndex
              ? "correct"
              : selected === i
                ? "wrong"
                : "dim";
          return (
            <div key={i} className={`option ${state}`}>
              <label className="option-choice">
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  checked={selected === i}
                  onChange={() => setSelected(i)}
                />
                <span className="option-letter" aria-hidden="true">{LETTERS[i]}</span>
                <span className="option-text">
                  <Markdown text={option.text} inline noLinks />
                </span>
                {committed && i === question.correctIndex && <span className="option-badge">Correct answer</span>}
                {committed && i === selected && i !== question.correctIndex && <span className="option-badge">Your answer</span>}
              </label>
              {committed && (
                <div className="option-explanation">
                  <Markdown text={option.explanation} skip={skipLinks} />
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
      {!committed && (
        <button className="button primary" onClick={commit} disabled={selected === null}>
          Check answer <kbd>Enter</kbd>
        </button>
      )}
      {committed && (
        <p className={`verdict ${selected === question.correctIndex ? "good" : "bad"}`} role="status">
          {selected === question.correctIndex ? "Correct." : "Not quite. Read the explanations above."}
        </p>
      )}
    </div>
  );
}

/** True when a key press is going into a text field, so shortcuts should not fire. */
export function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === "INPUT") {
    // Checkboxes, radios, sliders and buttons don't take typed text.
    return !NON_TEXT_INPUTS.has((el as HTMLInputElement).type);
  }
  return el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

const NON_TEXT_INPUTS = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "file", "color"]);
