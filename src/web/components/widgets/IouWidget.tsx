/**
 * Interactive IoU: a ground-truth box and a predicted box. Drag a box to move
 * it, drag its corner handle to resize it (or focus either and use the arrow
 * keys). The overlap is hatched, the union is tinted, and the readout shows
 * intersection, union and IoU with badges for the 0.5 and 0.75 thresholds.
 */
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import "./det.css";
import { type Box, intersection, intersectionArea, iou, unionArea } from "./detBoxes.ts";

type Rect = { x: number; y: number; w: number; h: number };
type Which = "gt" | "pred";
type Drag = { which: Which; kind: "move" | "resize"; px: number; py: number; start: Rect };

const W = 320;
const H = 240;
const MIN = 20;

const toBox = (r: Rect): Box => ({ x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y + r.h });

/** Keep a rectangle inside the canvas, whole pixels, at least MIN wide and tall. */
function fit(r: Rect): Rect {
  const w = Math.round(Math.max(MIN, Math.min(W, r.w)));
  const h = Math.round(Math.max(MIN, Math.min(H, r.h)));
  return { w, h, x: Math.round(Math.max(0, Math.min(W - w, r.x))), y: Math.round(Math.max(0, Math.min(H - h, r.y))) };
}

const PRESETS: { label: string; gt: Rect; pred: Rect }[] = [
  { label: "Half shift", gt: { x: 60, y: 70, w: 100, h: 100 }, pred: { x: 110, y: 70, w: 100, h: 100 } },
  { label: "Diagonal half shift", gt: { x: 60, y: 40, w: 100, h: 100 }, pred: { x: 110, y: 90, w: 100, h: 100 } },
  { label: "Oversized box", gt: { x: 110, y: 80, w: 80, h: 80 }, pred: { x: 70, y: 40, w: 160, h: 160 } },
];

const NAMES: Record<Which, string> = { gt: "Ground truth", pred: "Prediction" };
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function IouWidget() {
  const [boxes, setBoxes] = useState<Record<Which, Rect>>({
    gt: { x: 50, y: 50, w: 100, h: 100 },
    pred: { x: 80, y: 70, w: 110, h: 110 },
  });
  const [drag, setDrag] = useState<Drag | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const a = toBox(boxes.gt);
  const b = toBox(boxes.pred);
  const inter = intersectionArea(a, b);
  const union = unionArea(a, b);
  const score = iou(a, b);
  const overlap = intersection(a, b);

  const update = (which: Which, r: Rect) => setBoxes((prev) => ({ ...prev, [which]: fit(r) }));

  const svgPoint = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * W, y: ((e.clientY - box.top) / box.height) * H };
  };

  const startDrag = (which: Which, kind: Drag["kind"]) => (e: PointerEvent<SVGElement>) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = svgPoint(e);
    setDrag({ which, kind, px: p.x, py: p.y, start: boxes[which] });
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag || !svg.current) return;
    const p = svgPoint(e);
    const dx = p.x - drag.px;
    const dy = p.y - drag.py;
    const s = drag.start;
    update(drag.which, drag.kind === "move" ? { ...s, x: s.x + dx, y: s.y + dy } : { ...s, w: s.w + dx, h: s.h + dy });
  };

  /** Arrow keys move the box; with Shift (or on the corner handle) they resize it. */
  const onKey = (which: Which, resizeOnly: boolean) => (e: KeyboardEvent) => {
    const d = KEYS[e.key];
    if (!d) return;
    e.preventDefault();
    const step = 5;
    const r = boxes[which];
    const resize = resizeOnly || e.shiftKey;
    update(which, resize ? { ...r, w: r.w + d[0] * step, h: r.h + d[1] * step } : { ...r, x: r.x + d[0] * step, y: r.y + d[1] * step });
  };

  const drawBox = (which: Which) => {
    const r = boxes[which];
    const pos = `x ${r.x}, y ${r.y}, ${r.w} by ${r.h}`;
    return (
      <g className={`det-iou-box det-iou-${which}`}>
        <rect
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          className="det-iou-body"
          tabIndex={0}
          role="slider"
          aria-label={`${NAMES[which]} box. Arrow keys move it; Shift plus arrow keys resize it.`}
          aria-valuetext={pos}
          onPointerDown={startDrag(which, "move")}
          onKeyDown={onKey(which, false)}
        />
        <text x={r.x + 4} y={which === "gt" ? r.y - 5 : r.y + r.h + 14} className="det-label">
          {which === "gt" ? "ground truth" : "prediction"}
        </text>
        <circle
          cx={r.x + r.w}
          cy={r.y + r.h}
          r={11}
          className="det-handle"
          tabIndex={0}
          role="slider"
          aria-label={`${NAMES[which]} corner. Arrow keys resize the box.`}
          aria-valuetext={`${r.w} by ${r.h}`}
          onPointerDown={startDrag(which, "resize")}
          onKeyDown={onKey(which, true)}
        />
      </g>
    );
  };

  return (
    <figure className="widget det">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="det-svg det-svg-drag"
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
        role="group"
        aria-label={`Two boxes. Intersection ${inter}, union ${union}, IoU ${score.toFixed(2)}.`}
      >
        <defs>
          <pattern id="det-iou-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" className="det-hatch-line" />
          </pattern>
        </defs>
        <rect x={0} y={0} width={W} height={H} className="det-canvas" />
        {/* Union: both boxes tinted (the overlap is drawn once, so it reads as one region). */}
        <path
          className="det-iou-union"
          d={[a, b].map((r) => `M${r.x1},${r.y1}H${r.x2}V${r.y2}H${r.x1}Z`).join("")}
          fillRule="nonzero"
        />
        {overlap && (
          <rect
            x={overlap.x1}
            y={overlap.y1}
            width={overlap.x2 - overlap.x1}
            height={overlap.y2 - overlap.y1}
            className="det-iou-inter"
          />
        )}
        {drawBox("gt")}
        {drawBox("pred")}
      </svg>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>
            Intersection: <strong>{inter.toLocaleString()}</strong>
          </span>
          <span>
            Union: <strong>{union.toLocaleString()}</strong>
          </span>
          <span>
            IoU = {inter.toLocaleString()} / {union.toLocaleString()} = <strong>{score.toFixed(2)}</strong>
          </span>
        </div>
        <div className="det-badges">
          {[0.5, 0.75].map((t) => (
            <span key={t} className={`det-badge ${score >= t ? "is-pass" : "is-fail"}`}>
              {score >= t ? "✓" : "✗"} IoU ≥ {t}: {score >= t ? "match" : "no match"}
            </span>
          ))}
        </div>
        <div className="det-controls">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="button small-button" onClick={() => setBoxes({ gt: p.gt, pred: p.pred })}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="muted small">
          Solid box: ground truth. Dashed box: prediction. Hatched: intersection; tinted: union. Drag a box or its
          corner handle (or focus one and use the arrow keys). Try the presets: a half shift scores only 0.33.
        </p>
      </figcaption>
    </figure>
  );
}
