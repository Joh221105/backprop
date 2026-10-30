/** A single concept page, reached from links, search or the sidebar. */
import { useState } from "react";
import { suggestChoiceRating } from "../../core/review/rating.ts";
import { ConceptView } from "../components/ConceptView.tsx";
import { formatFromNow } from "../hooks.ts";
import { href } from "../router.ts";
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
