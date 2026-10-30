/**
 * Interactive visual for cosine similarity: two arrows from the origin.
 * Drag either arrowhead (or focus it and use the arrow keys) and watch the
 * angle and the cosine value update. Stretching an arrow changes its length
 * but not the score, which is the whole point.
 */
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

type Vec = { x: number; y: number };

const SIZE = 260;
const SCALE = 25; // pixels per unit
const MAX = 4.6; // max coordinate in units

const length = (v: Vec) => Math.hypot(v.x, v.y);
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;

export function CosineSimilarityWidget() {
  const [a, setA] = useState<Vec>({ x: 3, y: 1 });
  const [b, setB] = useState<Vec>({ x: 1, y: 3 });
  const [dragging, setDragging] = useState<"a" | "b" | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const cos = length(a) && length(b) ? dot(a, b) / (length(a) * length(b)) : 0;
  const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;

  const toScreen = (v: Vec) => ({ x: SIZE / 2 + v.x * SCALE, y: SIZE / 2 - v.y * SCALE });
  const clamp = (n: number) => Math.max(-MAX, Math.min(MAX, Math.round(n * 10) / 10));

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svg.current) return;
    const box = svg.current.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * SIZE;
    const py = ((e.clientY - box.top) / box.height) * SIZE;
    const v = { x: clamp((px - SIZE / 2) / SCALE), y: clamp((SIZE / 2 - py) / SCALE) };
    (dragging === "a" ? setA : setB)(v);
  };

  const nudge = (which: "a" | "b") => (e: KeyboardEvent) => {
    const step = 0.2;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const set = which === "a" ? setA : setB;
    set((v) => ({ x: clamp(v.x + d[0]!), y: clamp(v.y + d[1]!) }));
  };

  const arrow = (v: Vec, which: "a" | "b") => {
    const end = toScreen(v);
    return (
      <g className={`vec vec-${which}`}>
        <line x1={SIZE / 2} y1={SIZE / 2} x2={end.x} y2={end.y} markerEnd={`url(#head-${which})`} />
        <circle
          cx={end.x}
          cy={end.y}
          r={11}
          className="handle"
          tabIndex={0}
          role="slider"
          aria-label={`Arrow ${which.toUpperCase()}: (${v.x.toFixed(1)}, ${v.y.toFixed(1)}). Use arrow keys to move.`}
          aria-valuetext={`x ${v.x.toFixed(1)}, y ${v.y.toFixed(1)}`}
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture?.(e.pointerId);
            setDragging(which);
          }}
          onKeyDown={nudge(which)}
        />
        <text x={end.x + 10} y={end.y - 10} className="vec-label">
          {which.toUpperCase()}
        </text>
      </g>
    );
  };

  return (
    <figure className="widget">
      <svg
        ref={svg}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="widget-svg"
        onPointerMove={onMove}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
        aria-label="Two draggable arrows"
      >
        <defs>
          {(["a", "b"] as const).map((w) => (
            <marker key={w} id={`head-${w}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className={`head head-${w}`} />
            </marker>
          ))}
        </defs>
        <line x1={0} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} className="axis" />
        <line x1={SIZE / 2} y1={0} x2={SIZE / 2} y2={SIZE} className="axis" />
        {arrow(a, "a")}
        {arrow(b, "b")}
      </svg>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>
            Angle: <strong>{angle.toFixed(0)}°</strong>
          </span>
          <span>
            Cosine similarity: <strong>{cos.toFixed(2)}</strong>
          </span>
          <span className="muted">
            |A| = {length(a).toFixed(1)}, |B| = {length(b).toFixed(1)}
          </span>
        </div>
        <p className="muted small">
          Drag the arrowheads, or focus one and use the arrow keys. Make one arrow longer without turning it: the score
          stays the same.
        </p>
      </figcaption>
    </figure>
  );
}
