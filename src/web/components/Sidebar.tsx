/**
 * The module tree: Parts > Modules > Lessons > concepts, each concept with
 * its status (new, learning, review, mastered). Modules not written yet are
 * listed but greyed out.
 */
import { conceptStatus, type ConceptStatus } from "../../core/srs/labels.ts";
import { href, type Route } from "../router.ts";
import { useApp } from "../state.tsx";

export const STATUS_LABELS: Record<ConceptStatus, string> = {
  new: "New",
  learning: "Learning",
  review: "Review",
  mastered: "Mastered",
};

export function Sidebar({ id, open, route }: { id: string; open: boolean; route: Route }) {
  const { content, items, completedLessons } = useApp();
  const activeLesson =
    route.page === "lesson" ? route.lessonId : route.page === "concept" ? content.concepts[route.conceptId]?.lessonId : undefined;
  const activeConcept = route.page === "concept" ? route.conceptId : undefined;
  const activeModule = activeLesson ? content.lessons.find((l) => l.id === activeLesson)?.moduleId : undefined;

  return (
    <nav id={id} className={`sidebar${open ? " open" : ""}`} aria-label="Curriculum">
      <ul className="side-tools">
        <li><a href={href.search()}>Glossary search</a></li>
        <li><a href={href.add()}>Add a term</a></li>
        <li><a href={href.terms()}>Your terms</a></li>
        <li><a href={href.flagged()}>Flagged content</a></li>
        <li><a href={href.settings()}>Settings</a></li>
      </ul>
      {content.parts.map((part) => (
        <section key={part.id} className="side-part">
          <h2 className="side-part-title">{part.title}</h2>
          <ul className="side-modules">
            {content.modules
              .filter((m) => m.partId === part.id)
              .map((mod) => {
                const written = mod.lessonIds.length > 0;
                if (!written) {
                  return (
                    <li key={mod.id} className="side-module unwritten" title="Coming in a later content batch">
                      <span className="side-module-title">
                        {mod.order}. {mod.title}
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={mod.id} className="side-module">
                    <details open={mod.id === activeModule || undefined}>
                      <summary className="side-module-title">
                        {mod.order}. {mod.title}
                      </summary>
                      <ul className="side-lessons">
                        {mod.lessonIds.map((lessonId) => {
                          const lesson = content.lessons.find((l) => l.id === lessonId)!;
                          return (
                            <li key={lessonId}>
                              <a
                                href={href.lesson(lessonId)}
                                className={`side-lesson${lessonId === activeLesson ? " active" : ""}`}
                                aria-current={route.page === "lesson" && lessonId === activeLesson ? "page" : undefined}
                              >
                                {completedLessons.has(lessonId) && <span className="done-mark" aria-label="completed">✓ </span>}
                                {lesson.title}
                              </a>
                              <ul className="side-concepts">
                                {lesson.conceptIds.map((conceptId) => {
                                  const status = conceptStatus(items.get(conceptId));
                                  return (
                                    <li key={conceptId}>
                                      <a
                                        href={href.concept(conceptId)}
                                        className={conceptId === activeConcept ? "active" : undefined}
                                        aria-current={conceptId === activeConcept ? "page" : undefined}
                                      >
                                        <span className={`dot dot-${status}`} aria-hidden="true" />
                                        {content.concepts[conceptId]?.term}
                                        <span className="sr-only"> ({STATUS_LABELS[status]})</span>
                                      </a>
                                    </li>
                                  );
                                })}
                              </ul>
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <div className="side-legend" aria-hidden="true">
        {(Object.keys(STATUS_LABELS) as ConceptStatus[]).map((s) => (
          <span key={s}>
            <span className={`dot dot-${s}`} /> {STATUS_LABELS[s]}
          </span>
        ))}
      </div>
    </nav>
  );
}
