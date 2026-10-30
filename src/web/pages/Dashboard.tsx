/**
 * Home screen (PRD: Dashboard): start reviews, continue the next lesson,
 * the curriculum map as progress rings, key stats and the weakest concepts.
 */
import { parseComparePairId } from "../../core/content/lookup.ts";
import { conceptStatus } from "../../core/srs/labels.ts";
import { ActivityHeatmap } from "../components/ActivityHeatmap.tsx";
import { ProgressRing } from "../components/ProgressRing.tsx";
import { formatFromNow, useDailyQueue } from "../hooks.ts";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

export function Dashboard() {
  const app = useApp();
  const { content, items, completedLessons, progress } = app;
  const queue = useDailyQueue();
  const now = app.now();

  const nextLesson = content.lessons.find((l) => !completedLessons.has(l.id));
  const nextLessonModule = nextLesson && content.modules.find((m) => m.id === nextLesson.moduleId);

  const statuses = content.conceptOrder.map((id) => conceptStatus(items.get(id)));
  const learned = statuses.filter((s) => s !== "new").length;
  const mastered = statuses.filter((s) => s === "mastered").length;
  const plannedTotal = Object.keys(content.plannedModuleOf).length;

  const weakest = progress.reviewItems
    .filter((i) => !parseComparePairId(i.itemId) && content.concepts[i.itemId] && i.lapses > 0)
    .sort((a, b) => b.lapses - a.lapses || (a.fsrsState.model.stability as number) - (b.fsrsState.model.stability as number))
    .slice(0, 5);

  return (
    <div className="page dashboard">
      <h1 className="sr-only">Dashboard</h1>

      <section className="actions" aria-label="Next steps">
        <a className="button primary big" href={href.review()} aria-disabled={queue.queue.length === 0 || undefined}>
          Start reviews ({queue.queue.length} due)
        </a>
        {nextLesson && nextLessonModule ? (
          <a className="button big" href={href.lesson(nextLesson.id)}>
            Continue: Module {nextLessonModule.order}, {nextLesson.title}
          </a>
        ) : (
          <span className="muted">Every written lesson is complete. More content is on the way.</span>
        )}
        {queue.queue.length === 0 && queue.nextDueAt && (
          <p className="muted small">Next review is due {formatFromNow(queue.nextDueAt, now)}.</p>
        )}
        {queue.heldBack > 0 && (
          <p className="muted small">{queue.heldBack} more due today are held back by your daily limits.</p>
        )}
      </section>

      <section className="stats" aria-label="Stats">
        <Stat label="Concepts learned" value={`${learned} / ${content.conceptOrder.length}`} note={`${plannedTotal} planned in total`} />
        <Stat label="Mastered" value={String(mastered)} note="interval of 21+ days" />
        <Stat label="Due now" value={String(queue.queue.length)} />
        <Stat
          label="30-day retention"
          value={progress.retention30d === null ? "–" : `${Math.round(progress.retention30d * 100)}%`}
          note="mature reviews not forgotten"
        />
      </section>

      <section aria-labelledby="activity-title">
        <h2 id="activity-title">Last 90 days</h2>
        <ActivityHeatmap activity={progress.activity} now={now} />
      </section>

      <section aria-labelledby="map-title">
        <h2 id="map-title">Curriculum map</h2>
        {content.parts.map((part) => (
          <div key={part.id} className="map-part">
            <h3>{part.title}</h3>
            <ul className="map-modules">
              {content.modules
                .filter((m) => m.partId === part.id)
                .map((mod) => {
                  const ids = content.conceptOrder.filter((id) => content.concepts[id]!.moduleId === mod.id);
                  const counts = { mastered: 0, review: 0, learning: 0, total: ids.length };
                  for (const id of ids) {
                    const s = conceptStatus(items.get(id));
                    if (s !== "new") counts[s]++;
                  }
                  const written = mod.lessonIds.length > 0;
                  const inner = (
                    <>
                      <ProgressRing counts={counts} label={mod.title} size={56} />
                      <span className="map-title">
                        {mod.order}. {mod.title}
                        {!written && <span className="muted small"> (coming soon)</span>}
                      </span>
                    </>
                  );
                  return (
                    <li key={mod.id} className={`map-module${written ? "" : " unwritten"}`}>
                      {written ? <a href={href.lesson(mod.lessonIds[0]!)}>{inner}</a> : <div>{inner}</div>}
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        <p className="legend small">
          <span><span className="dot dot-mastered" /> Mastered</span>
          <span><span className="dot dot-review" /> Review</span>
          <span><span className="dot dot-learning" /> Learning</span>
          <span><span className="dot dot-new" /> Not learned</span>
        </p>
      </section>

      <section aria-labelledby="weak-title">
        <h2 id="weak-title">Weakest concepts</h2>
        {weakest.length === 0 ? (
          <p className="muted">Nothing forgotten yet. Concepts you forget show up here.</p>
        ) : (
          <ol className="weak-list">
            {weakest.map((i) => (
              <li key={i.itemId}>
                <a href={href.concept(i.itemId)}>{content.concepts[i.itemId]!.term}</a>{" "}
                <span className="muted small">
                  forgotten {i.lapses} time{i.lapses === 1 ? "" : "s"}
                  {i.lapses >= 3 && <span className="badge weak">Weak</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {progress.dev && <DevClock offsetDays={progress.dev.clockOffsetDays} />}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {note && <div className="stat-note muted small">{note}</div>}
    </div>
  );
}

/** Development only: shift the app's clock forward to see reviews come due. */
function DevClock({ offsetDays }: { offsetDays: number }) {
  const app = useApp();
  return (
    <section className="dev-panel" aria-labelledby="dev-title">
      <h2 id="dev-title">Time travel (development only)</h2>
      <p className="small">
        Simulated date: <strong>{app.now().toLocaleString()}</strong> ({offsetDays} day{offsetDays === 1 ? "" : "s"} ahead)
      </p>
      <div className="button-row">
        <button className="button" onClick={() => app.setClockOffset(offsetDays + 1)}>+1 day</button>
        <button className="button" onClick={() => app.setClockOffset(offsetDays + 7)}>+7 days</button>
        <button className="button" onClick={() => app.setClockOffset(offsetDays + 30)}>+30 days</button>
        <button className="button" onClick={() => app.setClockOffset(0)} disabled={offsetDays === 0}>Back to today</button>
      </div>
    </section>
  );
}
