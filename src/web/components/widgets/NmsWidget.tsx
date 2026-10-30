/**
 * Interactive non-maximum suppression on eight candidate boxes around two
 * overlapping cars. "Next step" runs one NMS iteration: keep the highest-scoring
 * box left, show every remaining box's IoU with it, and suppress those above
 * the threshold. The slider changes the threshold and restarts the run.
 */
import { useId, useState } from "react";
import "./det.css";
import { type Box, iou } from "./detBoxes.ts";

type Corner = "tl" | "tr" | "bl" | "br";
type Candidate = Box & { id: string; score: number; tag: Corner };
type Iteration = { keep: string; checked: { id: string; iou: number; suppressed: boolean }[] };

// Car 1 is in front; car 2 is partly behind it. A, B and C match the course example.
const CANDIDATES: Candidate[] = [
  { id: "A", x1: 100, y1: 100, x2: 200, y2: 200, score: 0.95, tag: "tl" },
  { id: "B", x1: 110, y1: 105, x2: 210, y2: 205, score: 0.9, tag: "br" },
  { id: "D", x1: 175, y1: 115, x2: 275, y2: 205, score: 0.85, tag: "tl" },
  { id: "C", x1: 95, y1: 98, x2: 190, y2: 195, score: 0.8, tag: "bl" },
  { id: "E", x1: 180, y1: 110, x2: 285, y2: 200, score: 0.75, tag: "tr" },
  { id: "F", x1: 120, y1: 92, x2: 215, y2: 190, score: 0.7, tag: "tr" },
  { id: "G", x1: 168, y1: 120, x2: 265, y2: 210, score: 0.6, tag: "br" },
  { id: "H", x1: 90, y1: 110, x2: 195, y2: 210, score: 0.45, tag: "bl" },
];

/** The full NMS run as a list of iterations (boxes sorted by score, greedy). */
function runNms(boxes: Candidate[], threshold: number): Iteration[] {
  let left = [...boxes].sort((p, q) => q.score - p.score);
  const steps: Iteration[] = [];
  while (left.length) {
    const [top, ...rest] = left as [Candidate, ...Candidate[]];
    const checked = rest.map((b) => ({ id: b.id, iou: iou(top, b), suppressed: iou(top, b) > threshold }));
    steps.push({ keep: top.id, checked });
    left = rest.filter((b) => !checked.find((c) => c.id === b.id)!.suppressed);
  }
  return steps;
}

const TAG_W = 46;
const TAG_H = 14;
function tagPos(b: Candidate) {
  const x = b.tag === "tl" || b.tag === "bl" ? b.x1 : b.x2 - TAG_W;
  const y = b.tag === "tl" || b.tag === "tr" ? b.y1 - TAG_H : b.y2;
  return { x, y };
}

export function NmsWidget() {
  const [threshold, setThreshold] = useState(0.5);
  const [step, setStep] = useState(0);
  const sliderId = useId();

  const trace = runNms(CANDIDATES, threshold);
  const done = trace.slice(0, step);
  const current = step > 0 ? trace[step - 1] : undefined;
  const kept = new Set(done.map((s) => s.keep));
  const suppressedBy = new Map<string, { by: string; iou: number }>();
  for (const s of done) for (const c of s.checked) if (c.suppressed) suppressedBy.set(c.id, { by: s.keep, iou: c.iou });
  const finished = step >= trace.length;

  const status = (id: string) => (kept.has(id) ? "kept" : suppressedBy.has(id) ? "suppressed" : "pending");
  const currentIou = (id: string) => current?.checked.find((c) => c.id === id);

  let message = "Boxes sorted by score. Press Next step to keep the top box and suppress its overlaps.";
  if (current) {
    const removed = current.checked.filter((c) => c.suppressed).map((c) => c.id);
    message = `Kept ${current.keep}. ${removed.length ? `Suppressed ${removed.join(", ")} (IoU above ${threshold.toFixed(2)}).` : "Nothing above the threshold."}`;
    if (finished) message += ` Done: ${[...kept].join(", ")} survive.`;
  }

  // Draw pending boxes first, then suppressed, then kept, so the important ones sit on top.
  const order = { suppressed: 0, pending: 1, kept: 2 };
  const drawOrder = [...CANDIDATES].sort((p, q) => order[status(p.id)] - order[status(q.id)]);

  return (
    <figure className="widget det">
      <svg viewBox="70 66 240 170" className="det-svg" role="img" aria-label={`Eight candidate boxes on two cars. ${message}`}>
        <rect x={70} y={66} width={240} height={170} className="det-canvas" />
        {/* Car 2 (behind) then car 1 (in front): simple silhouettes. */}
        {[
          { x: 182, y: 124 },
          { x: 104, y: 112 },
        ].map((c, i) => (
          <g key={i} className="det-car" transform={`translate(${c.x} ${c.y})`}>
            <path d="M0,50 L0,34 Q4,26 18,24 L28,6 Q32,2 40,2 L62,2 Q70,2 74,8 L82,24 Q92,26 92,34 L92,50 Z" />
            <circle cx={20} cy={52} r={11} />
            <circle cx={72} cy={52} r={11} />
          </g>
        ))}
        {/* Two passes: all outlines first, then all score tags, so no line crosses a tag. */}
        {drawOrder.map((b) => (
          <g key={b.id} className={`det-nms-box is-${status(b.id)}${current?.keep === b.id ? " is-top" : ""}`}>
            <rect x={b.x1} y={b.y1} width={b.x2 - b.x1} height={b.y2 - b.y1} className="det-nms-rect" />
          </g>
        ))}
        {drawOrder.map((b) => {
          const s = status(b.id);
          const t = tagPos(b);
          return (
            <g key={b.id} className={`det-nms-box is-${s}`}>
              <rect x={t.x} y={t.y} width={TAG_W} height={TAG_H} rx={2} className="det-nms-tag" />
              <text x={t.x + 3} y={t.y + 11} className="det-nms-tagtext">
                {s === "suppressed" ? "✗ " : s === "kept" ? "✓ " : ""}
                {b.id} {b.score.toFixed(2)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        <div className="det-controls">
          <label htmlFor={sliderId} className="det-slider">
            NMS threshold: <strong>{threshold.toFixed(2)}</strong>
            <input
              id={sliderId}
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={threshold}
              onChange={(e) => {
                setThreshold(Number(e.target.value));
                setStep(0);
              }}
            />
          </label>
          <button type="button" className="button small-button primary" disabled={finished} onClick={() => setStep(step + 1)}>
            Next step
          </button>
          <button type="button" className="button small-button" disabled={finished} onClick={() => setStep(trace.length)}>
            Run to end
          </button>
          <button type="button" className="button small-button" disabled={step === 0} onClick={() => setStep(0)}>
            Reset
          </button>
        </div>
        <p className="det-message" aria-live="polite">
          {message}
        </p>
        <table className="det-table">
          <thead>
            <tr>
              <th scope="col">Box</th>
              <th scope="col">Score</th>
              <th scope="col">IoU with {current ? current.keep : "kept box"}</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {[...CANDIDATES]
              .sort((p, q) => q.score - p.score)
              .map((b) => {
                const s = status(b.id);
                const cur = currentIou(b.id);
                const sup = suppressedBy.get(b.id);
                return (
                  <tr key={b.id} className={`is-${s}`}>
                    <td>{b.id}</td>
                    <td>{b.score.toFixed(2)}</td>
                    <td>{cur ? cur.iou.toFixed(2) : current?.keep === b.id ? "kept now" : "–"}</td>
                    <td>
                      {s === "kept" && "✓ kept"}
                      {s === "suppressed" && sup && `✗ removed by ${sup.by} (IoU ${sup.iou.toFixed(2)})`}
                      {s === "pending" && "waiting"}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        <p className="muted small">
          Step through at 0.5: one box per car survives. Raise the threshold to 0.9 and duplicates survive; lower it to
          0.1 and the car behind disappears.
        </p>
      </figcaption>
    </figure>
  );
}
