/**
 * A full concept page, in the PRD's order:
 *   1 term and aliases, 2 definition, 3 intuition (analogy, limit, builds on),
 *   4 how it works (simple + in depth for hard concepts), 5 visual,
 *   6 worked example, 7 common confusions, 8 connections, 9 from your notes,
 *   10 quick check.
 */
import type { ReactNode } from "react";
import type { BridgeRelation, Question } from "../../schema/content.ts";
import { conceptStatus } from "../../core/srs/labels.ts";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";
import { ChoiceQuestion, type ChoiceResult } from "./ChoiceQuestion.tsx";
import { Markdown } from "./Markdown.tsx";
import { STATUS_LABELS } from "./Sidebar.tsx";
import { hasVisual, Visual } from "./Visual.tsx";

const RELATION_LABELS: Record<BridgeRelation, string> = {
  extends: "extends",
  "fixes-flaw-in": "fixes a flaw in",
  "special-case-of": "is a special case of",
  contrasts: "contrasts with",
};

interface Props {
  conceptId: string;
  /** Called when the quick check is answered. Omit to hide the quick check. */
  onQuickCheck?: (question: Question, result: ChoiceResult) => void;
  /** Show the "Module N: title" line (hidden inside a lesson, whose header already shows it). */
  showModule?: boolean;
}

export function ConceptView({ conceptId, onQuickCheck, showModule = true }: Props) {
  const { content, items } = useApp();
  const c = content.concepts[conceptId];
  if (!c) return <p>This concept has not been written yet.</p>;

  const skip = [c.id];
  const status = conceptStatus(items.get(c.id));
  const quickCheck = content.questions.find(
    (q): q is Extract<Question, { type: "mcq" }> => q.type === "mcq" && q.quickCheck && q.conceptIds.includes(c.id),
  );
  const collision = content.collisions.find((g) => g.conceptIds.includes(c.id));
  const mod = content.modules.find((m) => m.id === c.moduleId);

  return (
    <article className="concept" aria-labelledby={`term-${c.id}`}>
      {/* 1. Term and aliases */}
      <header className="concept-header">
        {showModule && mod && <p className="eyebrow">Module {mod.order}: {mod.title}</p>}
        <h1 id={`term-${c.id}`}>
          {c.term}
          {c.aliases.length > 0 && <span className="aliases"> ({c.aliases.join(", ")})</span>}
        </h1>
        <div className="badges">
          <span className={`badge status-${status}`}>{STATUS_LABELS[status]}</span>
          <span className="badge">{c.core ? "Core" : "Glossary"}</span>
          {c.difficulty === "hard" && <span className="badge hard">Hard</span>}
          <span className="badge">{c.source === "notes" ? "From your notes" : "Added"}</span>
        </div>
        {c.disambiguation && (
          <div className="callout info" role="note">
            <strong>Not to be confused with</strong> the other meanings of “{collision?.word ?? c.term}”:{" "}
            <Markdown text={c.disambiguation} inline skip={skip} />
          </div>
        )}
      </header>

      {/* 2. Definition */}
      <div className="definition">
        <Markdown text={c.definition} skip={skip} />
      </div>

      {/* 3. Intuition */}
      <Section title="Intuition">
        <div className="analogy">
          <Markdown text={c.analogy} skip={skip} />
        </div>
        <div className="analogy-limit">
          <strong>Where the analogy breaks down: </strong>
          <Markdown text={c.analogyLimit} inline skip={skip} />
        </div>
        {c.bridges.length > 0 && (
          <div className="builds-on">
            <h3>Builds on</h3>
            <ul>
              {c.bridges.map((b) => (
                <li key={b.conceptId}>
                  <ConceptLink id={b.conceptId} /> <span className="muted">({RELATION_LABELS[b.relation]})</span>:{" "}
                  <Markdown text={b.sentence} inline skip={[...skip, b.conceptId]} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      {/* 4. How it works */}
      <Section title="How it works">
        {c.difficulty === "hard" && c.simpleExplanation ? (
          <>
            <h3 className="layer-title">Simple explanation</h3>
            <Markdown text={c.simpleExplanation} skip={skip} />
            <details className="in-depth">
              <summary>In depth</summary>
              <Markdown text={c.deepExplanation} skip={skip} />
            </details>
          </>
        ) : (
          <Markdown text={c.deepExplanation} skip={skip} />
        )}
      </Section>

      {/* 5. Visual (optional) */}
      {hasVisual(c.id, c.visual) && (
        <Section title="Visual">
          <Visual conceptId={c.id} visual={c.visual} />
        </Section>
      )}

      {/* 6. Worked example */}
      <Section title="Worked example">
        <Markdown text={c.example} skip={skip} />
      </Section>

      {/* 7. Common confusions */}
      <Section title="Common confusions">
        <Markdown text={c.confusions} skip={skip} />
      </Section>

      {/* 8. Connections */}
      <Section title="Connections">
        <Connections label="Prerequisites" ids={c.prerequisites} />
        <Connections label="Related" ids={c.related} />
        <Connections label="Compare with" ids={c.compareWith} />
        {c.prerequisites.length + c.related.length + c.compareWith.length === 0 && (
          <p className="muted">No connections listed.</p>
        )}
      </Section>

      {/* 9. From your notes */}
      {c.notesOriginal && (
        <details className="notes-panel">
          <summary>From your notes{c.notesCorrection ? " (includes a correction)" : ""}</summary>
          <pre className="notes-original">{c.notesOriginal}</pre>
          {c.notesCorrection && (
            <div className="callout correction" role="note">
              <strong>Correction: </strong>
              <Markdown text={c.notesCorrection} inline skip={skip} />
            </div>
          )}
        </details>
      )}

      {/* 10. Quick check */}
      {onQuickCheck && quickCheck && (
        <Section title="Quick check">
          <ChoiceQuestion key={quickCheck.id} question={quickCheck} skipLinks={skip} onCommit={(r) => onQuickCheck(quickCheck, r)} />
        </Section>
      )}
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="concept-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A link to a concept if it is written, otherwise its id as plain text marked "coming later". */
export function ConceptLink({ id }: { id: string }) {
  const { content } = useApp();
  const c = content.concepts[id];
  if (c) return <a href={href.concept(id)}>{c.term}</a>;
  const label = id.replace(/-/g, " ");
  return (
    <span className="unwritten-link" title="This concept is written in a later content batch">
      {label} <span className="muted small">(coming later)</span>
    </span>
  );
}

function Connections({ label, ids }: { label: string; ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <div className="connections">
      <h3>{label}</h3>
      <ul className="chips">
        {ids.map((id) => (
          <li key={id}>
            <ConceptLink id={id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
