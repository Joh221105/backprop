/** A single concept page, reached from links, search or the sidebar. */
import { useState } from "react";
import { suggestChoiceRating } from "../../core/review/rating.ts";
import { ConceptLink, ConceptView } from "../components/ConceptView.tsx";
import { Markdown } from "../components/Markdown.tsx";
import { needsAuthoring } from "../../core/content/user-concepts.ts";
import { formatFromNow } from "../hooks.ts";
import { href, navigate } from "../router.ts";
import { useApp } from "../state.tsx";

export function ConceptPage({ conceptId }: { conceptId: string }) {
  const app = useApp();
  const { content, items } = app;
  const concept = content.concepts[conceptId];
  const [busy, setBusy] = useState(false);
  if (!concept) {
    return (
      <div className="page">
        <h1>Not written yet</h1>
        <p>
          This concept is planned for a later content batch. <a href={href.dashboard()}>Go home</a>.
        </p>
      </div>
    );
  }
  if (concept.source === "user-added") return <UserConceptPage conceptId={conceptId} />;
  const item = items.get(conceptId);
  const lesson = content.lessons.find((l) => l.id === concept.lessonId);

  return (
    <div className="page">
      <div className="concept-toolbar">
        {lesson && (
          <a href={href.lesson(lesson.id, lesson.conceptIds.indexOf(conceptId))} className="small">
            Open in lesson: {lesson.title}
          </a>
        )}
        {item ? (
          <span className="muted small">Next review {formatFromNow(item.due, app.now())}</span>
        ) : (
          <button
            className="button small-button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await app.addToReviews(conceptId).finally(() => setBusy(false));
            }}
          >
            Add to reviews
          </button>
        )}
      </div>
      <ConceptView
        conceptId={conceptId}
        onQuickCheck={(question, result) =>
          void app.answer({
            promptId: question.id,
            conceptId,
            context: "quick-check",
            response: { chosenIndex: result.chosenIndex },
            autoResult: result.correct ? "correct" : "wrong",
            rating: suggestChoiceRating(result.correct),
          })
        }
      />
    </div>
  );
}

/** A concept the learner added: only what they typed, plus delete. */
function UserConceptPage({ conceptId }: { conceptId: string }) {
  const app = useApp();
  const concept = app.progress.userConcepts.find((c) => c.id === conceptId);
  const item = app.items.get(conceptId);
  const [confirming, setConfirming] = useState(false);
  if (!concept) return null; // just deleted; navigation is on its way
  const mod = app.content.modules.find((m) => m.id === concept.moduleId);

  return (
    <div className="page">
      <div className="concept-toolbar">
        <a href={href.terms()} className="small">Your terms</a>
        {item && <span className="muted small">Next review {formatFromNow(item.due, app.now())}</span>}
      </div>
      <article className="concept">
        <header className="concept-header">
          {mod && <p className="eyebrow">Module {mod.order}: {mod.title}</p>}
          <h1>
            {concept.term}
            {concept.aliases.length > 0 && <span className="aliases"> ({concept.aliases.join(", ")})</span>}
          </h1>
          <div className="badges">
            <span className="badge">Your term</span>
            {needsAuthoring(concept) && <span className="badge">Needs authoring</span>}
          </div>
        </header>
        <div className="definition">
          <Markdown text={concept.definition} skip={[concept.id]} />
        </div>
        {concept.analogy && (
          <section className="concept-section">
            <h2>Analogy</h2>
            <Markdown text={concept.analogy} skip={[concept.id]} />
          </section>
        )}
        {concept.notes && (
          <section className="concept-section">
            <h2>Your notes</h2>
            <pre className="notes-original">{concept.notes}</pre>
          </section>
        )}
        {concept.related.length > 0 && (
          <section className="concept-section">
            <h2>Related</h2>
            <ul className="chips">
              {concept.related.map((id) => (
                <li key={id}>
                  <ConceptLink id={id} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="muted small">
          Added {new Date(concept.createdAt).toLocaleDateString()}. A later content batch can turn this into a full concept page with
          lessons and questions.
        </p>
        <div className="button-row">
          {!confirming ? (
            <button className="button" onClick={() => setConfirming(true)}>Delete this term</button>
          ) : (
            <>
              <span>Delete “{concept.term}” and its review history?</span>
              <button
                className="button danger"
                onClick={async () => {
                  await app.deleteTerm(concept.id);
                  navigate(href.terms());
                }}
              >
                Yes, delete
              </button>
              <button className="button" onClick={() => setConfirming(false)}>Cancel</button>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
