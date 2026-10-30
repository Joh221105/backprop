/**
 * The learner's own terms, with the "Needs authoring" list (PRD: Add a term):
 * terms without full content, which a later content session can promote into
 * proper content files with lessons and questions.
 */
import { needsAuthoring } from "../../core/content/user-concepts.ts";
import { formatFromNow } from "../hooks.ts";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

export function TermsPage() {
  const app = useApp();
  const terms = [...app.progress.userConcepts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const toAuthor = terms.filter(needsAuthoring);

  return (
    <div className="page">
      <h1>Your terms</h1>
      <p>
        <a className="button primary" href={href.add()}>Add a term</a>
      </p>
      {terms.length === 0 ? (
        <p className="muted">You haven't added any terms yet.</p>
      ) : (
        <ul className="results">
          {terms.map((t) => {
            const item = app.items.get(t.id);
            return (
              <li key={t.id} className="result">
                <a href={href.concept(t.id)} className="result-term">{t.term}</a>
                <p className="result-def">{t.definition}</p>
                <p className="result-meta small">
                  <span>Added {new Date(t.createdAt).toLocaleDateString()}</span>
                  {item && <span>Next review {formatFromNow(item.due, app.now())}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <h2>Needs authoring</h2>
      <p className="muted small">
        Terms missing a full explanation, example or analogy. A future content session can promote them into the course with
        lessons and questions.
      </p>
      {toAuthor.length === 0 ? (
        <p className="muted">Nothing waiting.</p>
      ) : (
        <ul>
          {toAuthor.map((t) => (
            <li key={t.id}>
              <a href={href.concept(t.id)}>{t.term}</a> <span className="muted small">({t.id})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
