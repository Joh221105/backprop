/**
 * Flagged content (PRD: Rules for all types): every question or card the
 * learner flagged as wrong or confusing, so the content can be fixed later.
 */
import { useState } from "react";
import type { Flag } from "../../schema/progress.ts";
import { Markdown } from "../components/Markdown.tsx";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

export function FlaggedPage() {
  const app = useApp();
  const [showResolved, setShowResolved] = useState(false);
  const flags = [...app.progress.flags]
    .filter((f) => showResolved || !f.resolved)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const open = app.progress.flags.filter((f) => !f.resolved).length;

  return (
    <div className="page">
      <h1>Flagged content</h1>
      <p className="muted">
        {open} open flag{open === 1 ? "" : "s"}. Flags stay on this computer; a content session can use this list to fix them.
      </p>
      <label className="check">
        <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> Show resolved
      </label>
      {flags.length === 0 ? (
        <p className="muted">Nothing flagged.</p>
      ) : (
        <ul className="results">
          {flags.map((f) => (
            <FlagRow key={f.id} flag={f} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FlagRow({ flag }: { flag: Flag }) {
  const app = useApp();
  const { content } = app;
  const question = content.questions.find((q) => q.id === flag.targetId);
  const card = content.flashcards.find((c) => c.id === flag.targetId);
  const conceptId = question?.conceptIds[0] ?? (card ? (card.kind === "compare" ? card.pairIds[0] : card.conceptId) : flag.targetId);
  const concept = content.concepts[conceptId];
  const text = question?.prompt ?? card?.front ?? concept?.term ?? flag.targetId;

  return (
    <li className={`result${flag.resolved ? " resolved" : ""}`}>
      <p className="result-meta small">
        <span>{question ? `Question (${question.type})` : card ? "Flashcard" : "Concept"}</span>
        <span><code>{flag.targetId}</code></span>
        <span>{new Date(flag.createdAt).toLocaleDateString()}</span>
      </p>
      <div className="result-def">
        <Markdown text={text} noLinks />
      </div>
      {flag.reason && <p><strong>Your note:</strong> {flag.reason}</p>}
      <p className="small">
        {concept && <a href={href.concept(conceptId)}>Open {concept.term}</a>}{" "}
        <button className="link-button" onClick={() => app.setFlagResolved(flag.id, !flag.resolved)}>
          {flag.resolved ? "Reopen" : "Mark resolved"}
        </button>
      </p>
    </li>
  );
}
