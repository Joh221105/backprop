/**
 * Interactive 1D gradient descent (serves gradient-descent and learning-rate).
 * Pick a loss curve, a start point and a learning rate, then Step or Play:
 * each step is w <- w - lr * L'(w), drawn as an arrow along the curve, with a
 * small loss-against-step chart below. On the course's running example
 * L(w) = (2w - 8)^2 each step multiplies the gap to w = 4 by (1 - 8 lr).
 */
import { useEffect, useId, useRef, useState } from "react";
import "./ml.css";

type Curve = {
  name: string;
  label: string;
  loss: (w: number) => number;
  slope: (w: number) => number;
  wMin: number;
  wMax: number;
  lMax: number;
  start: number;
};

const CURVES: Record<"bowl" | "dips", Curve> = {
  bowl: {
    name: "bowl",
    label: "One bowl: L(w) = (2w − 8)²",
    loss: (w) => (2 * w - 8) ** 2,
    slope: (w) => 8 * w - 32,
    wMin: -1,
    wMax: 9,
    lMax: 100,
    start: 0,
  },
  dips: {
    name: "dips",
    label: "Two dips: L(w) = w⁴/4 − 2w² + 0.8w + 6",
    loss: (w) => w ** 4 / 4 - 2 * w ** 2 + 0.8 * w + 6,
    slope: (w) => w ** 3 - 4 * w + 0.8,
    wMin: -3.2,
    wMax: 3.2,
    lMax: 15,
    start: 2.8,
  },
};

const PRESETS = [0.01, 0.05, 0.2, 0.25, 0.3];
const MAX_STEPS = 40;
// Log-scale slider: position 0..100 maps to 0.001..0.3
const lrFromPos = (p: number) => 0.001 * 300 ** (p / 100);
const posFromLr = (lr: number) => (100 * Math.log(lr / 0.001)) / Math.log(300);
const fmt = (n: number, d = 3) => (Math.abs(n) >= 1e5 ? n.toExponential(2) : n.toFixed(d));
const diverged = (w: number) => !Number.isFinite(w) || Math.abs(w) > 1e6;

// Layout of the two panels inside one SVG
const W = 560;
const P = { l: 44, r: 14, t: 24, h: 222 }; // curve panel
const Q = { t: 290, h: 110 }; // loss-vs-step panel

export function GradientDescentWidget() {
  const id = useId();
  const [curveKey, setCurveKey] = useState<"bowl" | "dips">("bowl");
  const curve = CURVES[curveKey];
  const [start, setStart] = useState(curve.start);
  const [lr, setLr] = useState(0.05);
  const [path, setPath] = useState<number[]>([curve.start]);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const current = path[path.length - 1] ?? start;
  const done = diverged(current) || path.length > MAX_STEPS || Math.abs(curve.slope(current)) < 1e-4;

  const reset = (s = start) => {
    setPlaying(false);
    setPath([s]);
  };
  const step = () => setPath((p) => (p.length > MAX_STEPS || diverged(p[p.length - 1]!) ? p : [...p, p[p.length - 1]! - lr * curve.slope(p[p.length - 1]!)]));

  // Play: one step every 350 ms until done; with reduced motion, jump straight to the end.
  useEffect(() => {
    if (!playing) return;
    if (done) {
      setPlaying(false);
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setPath((p) => {
        const out = [...p];
        while (out.length <= MAX_STEPS && !diverged(out[out.length - 1]!)) out.push(out[out.length - 1]! - lr * curve.slope(out[out.length - 1]!));
        return out;
      });
      setPlaying(false);
      return;
    }
    timer.current = window.setTimeout(step, 350);
    return () => window.clearTimeout(timer.current);
  });

  // Scales
  const x = (w: number) => P.l + ((w - curve.wMin) / (curve.wMax - curve.wMin)) * (W - P.l - P.r);
  const y = (l: number) => P.t + P.h - (l / curve.lMax) * P.h;
  const curvePts = Array.from({ length: 121 }, (_, i) => curve.wMin + ((curve.wMax - curve.wMin) * i) / 120);
  const curveD = curvePts.map((w, i) => `${i ? "L" : "M"}${x(w).toFixed(1)},${y(Math.min(curve.loss(w), curve.lMax * 1.5)).toFixed(1)}`).join("");
  const shown = path.filter((w) => !diverged(w));

  const losses = shown.map((w) => curve.loss(w));
  const lossMax = Math.max(...losses, 1e-9);
  const nMax = Math.max(10, path.length - 1);
  const qx = (i: number) => P.l + (i / nMax) * (W - P.l - P.r);
  const qy = (l: number) => Q.t + Q.h - (l / lossMax) * Q.h;

  const factor = 1 - 8 * lr;
  const regime =
    Math.abs(factor) < 1 ? (factor >= 0 ? "settles smoothly" : "zigzags but settles") : Math.abs(factor) === 1 ? "bounces forever" : "diverges";
  const offChart = current < curve.wMin || current > curve.wMax || curve.loss(current) > curve.lMax;

  return (
    <figure className="widget">
      <div className="ml-controls">
        <label>
          Loss curve
          <select
            value={curveKey}
            onChange={(e) => {
              const k = e.target.value as "bowl" | "dips";
              setCurveKey(k);
              setStart(CURVES[k].start);
              setPlaying(false);
              setPath([CURVES[k].start]);
            }}
          >
            <option value="bowl">{CURVES.bowl.label}</option>
            <option value="dips">{CURVES.dips.label}</option>
          </select>
        </label>
      </div>
      <svg viewBox={`0 0 ${W} ${Q.t + Q.h + 30}`} className="ml-svg" role="img" aria-label={`Gradient descent on ${curve.label}. ${path.length - 1} steps taken from w = ${fmt(start, 2)} with learning rate ${fmt(lr)}.`}>
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x={P.l} y={P.t} width={W - P.l - P.r} height={P.h} />
          </clipPath>
          <marker id={`${id}-head`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 z" className="ml-gd-head" />
          </marker>
        </defs>
        <rect x={P.l} y={P.t} width={W - P.l - P.r} height={P.h} className="ml-plot-bg" />
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(f * curve.lMax)} y2={y(f * curve.lMax)} className="ml-grid" />
            <text x={P.l - 6} y={y(f * curve.lMax) + 4} textAnchor="end" className="ml-tick">{f * curve.lMax}</text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const w = curve.wMin + f * (curve.wMax - curve.wMin);
          return <text key={f} x={x(w)} y={P.t + P.h + 15} textAnchor="middle" className="ml-tick">{fmt(w, 1)}</text>;
        })}
        <text x={W - P.r} y={P.t + P.h + 28} textAnchor="end" className="ml-muted-text">weight w</text>
        <text x={P.l} y={P.t - 8} className="ml-muted-text">loss L(w)</text>
        <g clipPath={`url(#${id}-clip)`}>
          <path d={curveD} className="ml-line ml-s1" />
          {shown.slice(1).map((w, i) => (
            <line key={i} x1={x(shown[i]!)} y1={y(curve.loss(shown[i]!))} x2={x(w)} y2={y(curve.loss(w))} className="ml-gd-path" markerEnd={`url(#${id}-head)`} />
          ))}
          {shown.map((w, i) => (
            <circle key={i} cx={x(w)} cy={y(curve.loss(w))} r={i === shown.length - 1 ? 6 : 3} className="ml-gd-current" />
          ))}
        </g>
        {curveKey === "bowl" && <text x={x(4)} y={y(0) - 8} textAnchor="middle" className="ml-muted-text">minimum w = 4</text>}

        {/* Loss against step */}
        <text x={P.l} y={Q.t - 8} className="ml-title">Loss after each step</text>
        <line x1={P.l} x2={W - P.r} y1={Q.t + Q.h} y2={Q.t + Q.h} className="ml-axis" />
        <line x1={P.l} x2={P.l} y1={Q.t} y2={Q.t + Q.h} className="ml-axis" />
        <text x={P.l - 6} y={Q.t + 4} textAnchor="end" className="ml-tick">{fmt(lossMax, lossMax < 10 ? 2 : 0)}</text>
        <text x={P.l - 6} y={Q.t + Q.h + 4} textAnchor="end" className="ml-tick">0</text>
        <text x={W - P.r} y={Q.t + Q.h + 15} textAnchor="end" className="ml-tick">step {nMax}</text>
        <path d={losses.map((l, i) => `${i ? "L" : "M"}${qx(i).toFixed(1)},${qy(l).toFixed(1)}`).join("")} className="ml-line ml-s2" />
        {losses.map((l, i) => <circle key={i} cx={qx(i)} cy={qy(l)} r={2.5} className="ml-dot ml-s2" />)}
      </svg>

      <div className="ml-controls">
        <label>
          Learning rate <span className="ml-num">{fmt(lr)}</span>
          <input type="range" min={0} max={100} step={1} value={posFromLr(lr)} aria-valuetext={`learning rate ${fmt(lr)}`}
            onChange={(e) => { setLr(Number(lrFromPos(Number(e.target.value)).toPrecision(2))); reset(); }} />
        </label>
        <span role="group" aria-label="Learning-rate presets" className="ml-controls" style={{ marginTop: 0 }}>
          {PRESETS.map((p) => (
            <button key={p} type="button" className="button small-button" aria-pressed={lr === p} onClick={() => { setLr(p); reset(); }}>{p}</button>
          ))}
        </span>
      </div>
      <div className="ml-controls">
        <label>
          Start w <span className="ml-num">{fmt(start, 1)}</span>
          <input type="range" min={curve.wMin + 0.2} max={curve.wMax - 0.2} step={0.1} value={start}
            onChange={(e) => { const s = Number(e.target.value); setStart(s); reset(s); }} />
        </label>
        <button type="button" className="button primary" onClick={step} disabled={done}>Step</button>
        <button type="button" className="button" onClick={() => setPlaying((p) => !p)} disabled={done && !playing}>{playing ? "Pause" : "Play"}</button>
        <button type="button" className="button" onClick={() => reset()}>Reset</button>
      </div>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>Step <strong className="ml-num">{path.length - 1}</strong></span>
          {diverged(current) ? (
            <span className="ml-warn">Diverged: w flew off to infinity</span>
          ) : (
            <>
              <span>w = <strong className="ml-num">{fmt(current)}</strong></span>
              <span>L(w) = <strong className="ml-num">{fmt(curve.loss(current))}</strong></span>
              <span>L′(w) = <span className="ml-num">{fmt(curve.slope(current))}</span></span>
              {offChart && <span className="ml-warn">off the chart</span>}
            </>
          )}
        </div>
        {curveKey === "bowl" && (
          <p className="ml-note">
            Each step: w − 4 becomes (1 − 8 × {fmt(lr)}) × (w − 4) = <span className="ml-num">{fmt(factor)}</span> × the gap, so it {regime}.
          </p>
        )}
        <p className="muted small">
          Try the presets: 0.01 crawls, 0.05 slides in, 0.2 zigzags, 0.25 bounces forever, 0.3 diverges. On the two-dip
          curve, starts on different sides end in different dips.
        </p>
      </figcaption>
    </figure>
  );
}
