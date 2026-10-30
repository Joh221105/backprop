/**
 * Interactive overfitting demo: ten noisy training points along a gentle curve
 * and a polynomial of degree 1-9 fitted to them by least squares. A second
 * chart plots training and validation error (mean squared error) against
 * degree: training error falls to 0 at degree 9, validation error is lowest
 * around degree 3 and then climbs.
 */
import { useState } from "react";
import "./ml.css";

const truth = (x: number) => Math.sin(1.8 * Math.PI * x);
const TRAIN_NOISE = [0.18, -0.22, 0.1, 0.25, -0.15, -0.08, 0.2, -0.25, 0.12, -0.1];
const VAL_NOISE = [-0.05, 0.1, -0.15, 0.12, -0.08, 0.15, -0.1, 0.05, 0.12, -0.14];
const TRAIN = TRAIN_NOISE.map((n, i) => ({ x: 0.05 + 0.1 * i, y: truth(0.05 + 0.1 * i) + n }));
const VAL = VAL_NOISE.map((n, i) => ({ x: 0.02 + 0.107 * i, y: truth(0.02 + 0.107 * i) + n }));

// Polynomial in u = 2x - 1 (keeps the maths well conditioned on [0, 1]).
const basis = (x: number, d: number) => Array.from({ length: d + 1 }, (_, j) => (2 * x - 1) ** j);
const evalPoly = (c: number[], x: number) => basis(x, c.length - 1).reduce((s, b, j) => s + b * c[j]!, 0);

/** Least squares via Householder QR: minimise |A c - b|. */
function leastSquares(A0: number[][], b0: number[]): number[] {
  const A = A0.map((r) => r.slice());
  const b = b0.slice();
  const m = A.length, n = A[0]!.length;
  for (let k = 0; k < n; k++) {
    let norm = 0;
    for (let i = k; i < m; i++) norm += A[i]![k]! ** 2;
    norm = Math.sqrt(norm);
    const alpha = A[k]![k]! > 0 ? -norm : norm;
    const v = A.map((r, i) => (i < k ? 0 : r[k]!));
    v[k] = v[k]! - alpha;
    const vv = v.reduce((s, t) => s + t * t, 0);
    if (vv === 0) continue;
    for (let j = k; j < n; j++) {
      let dot = 0;
      for (let i = k; i < m; i++) dot += v[i]! * A[i]![j]!;
      for (let i = k; i < m; i++) A[i]![j] = A[i]![j]! - (2 * dot * v[i]!) / vv;
    }
    let dot = 0;
    for (let i = k; i < m; i++) dot += v[i]! * b[i]!;
    for (let i = k; i < m; i++) b[i] = b[i]! - (2 * dot * v[i]!) / vv;
  }
  const c = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i]!;
    for (let j = i + 1; j < n; j++) s -= A[i]![j]! * c[j]!;
    c[i] = s / A[i]![i]!;
  }
  return c;
}

const fit = (d: number) => leastSquares(TRAIN.map((p) => basis(p.x, d)), TRAIN.map((p) => p.y));
const mse = (c: number[], pts: { x: number; y: number }[]) => pts.reduce((s, p) => s + (evalPoly(c, p.x) - p.y) ** 2, 0) / pts.length;
const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const FITS = DEGREES.map(fit);
const ERRORS = FITS.map((c) => ({ train: mse(c, TRAIN), val: mse(c, VAL) }));
const BEST = ERRORS.reduce((best, e, i) => (e.val < ERRORS[best]!.val ? i : best), 0) + 1;

const fmtErr = (v: number) => (v < 1e-6 ? "≈ 0" : v.toFixed(3));
const W = 300, H = 230, M = { l: 38, r: 10, t: 22, b: 30 };
// Fit panel scales
const fx = (x: number) => M.l + x * (W - M.l - M.r);
const fy = (y: number) => M.t + ((1.8 - y) / 3.6) * (H - M.t - M.b);
// Error panel scales (log y from 0.001 to 10)
const ex = (d: number) => M.l + ((d - 1) / 8) * (W - M.l - M.r);
const ey = (v: number) => M.t + ((1 - Math.log10(Math.max(v, 0.001))) / 4) * (H - M.t - M.b);

export function OverfittingWidget() {
  const [deg, setDeg] = useState(1);
  const c = FITS[deg - 1]!;
  const e = ERRORS[deg - 1]!;
  const curve = Array.from({ length: 201 }, (_, i) => i / 200)
    .map((x, i) => `${i ? "L" : "M"}${fx(x).toFixed(1)},${fy(Math.max(-3, Math.min(3, evalPoly(c, x)))).toFixed(1)}`)
    .join("");
  const label = deg < BEST ? "underfitting" : deg > BEST + 1 ? "overfitting" : "good fit";
  const errLine = (k: "train" | "val") => ERRORS.map((v, i) => `${i ? "L" : "M"}${ex(i + 1)},${ey(v[k])}`).join("");

  return (
    <figure className="widget">
      <div className="ml-two-panel">
        <svg viewBox={`0 0 ${W} ${H}`} className="ml-svg" role="img" aria-label={`Ten training points and a degree ${deg} polynomial fitted to them; ${label}.`}>
          <defs>
            <clipPath id="ml-of-clip"><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath>
          </defs>
          <text x={M.l} y={14} className="ml-title">Degree {deg} fit</text>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} className="ml-plot-bg" />
          <line x1={M.l} x2={W - M.r} y1={fy(0)} y2={fy(0)} className="ml-grid" />
          <text x={M.l - 5} y={fy(0) + 4} textAnchor="end" className="ml-tick">0</text>
          <text x={M.l - 5} y={fy(1.5) + 4} textAnchor="end" className="ml-tick">1.5</text>
          <text x={M.l - 5} y={fy(-1.5) + 4} textAnchor="end" className="ml-tick">−1.5</text>
          <path d={curve} className="ml-line ml-s1" clipPath="url(#ml-of-clip)" />
          {VAL.map((p, i) => <circle key={`v${i}`} cx={fx(p.x)} cy={fy(p.y)} r={4} className="ml-val-pt" />)}
          {TRAIN.map((p, i) => <circle key={`t${i}`} cx={fx(p.x)} cy={fy(p.y)} r={4} className="ml-train-pt" />)}
          <text x={W - M.r} y={H - 8} textAnchor="end" className="ml-muted-text">● training ○ validation</text>
        </svg>

        <svg viewBox={`0 0 ${W} ${H}`} className="ml-svg" role="img" aria-label={`Training and validation error against polynomial degree. Validation error is lowest at degree ${BEST}.`}>
          <text x={M.l} y={14} className="ml-title">Error against degree (log scale)</text>
          <rect x={ex(deg) - 12} y={M.t} width={24} height={H - M.t - M.b} className="ml-current-deg" />
          {[0.001, 0.01, 0.1, 1, 10].map((v) => (
            <g key={v}>
              <line x1={M.l} x2={W - M.r} y1={ey(v)} y2={ey(v)} className="ml-grid" />
              <text x={M.l - 5} y={ey(v) + 4} textAnchor="end" className="ml-tick">{v}</text>
            </g>
          ))}
          {DEGREES.map((d) => <text key={d} x={ex(d)} y={H - M.b + 14} textAnchor="middle" className="ml-tick">{d}</text>)}
          <text x={M.l + 2} y={H - 3} className="ml-muted-text">← underfitting</text>
          <text x={W - M.r} y={H - 3} textAnchor="end" className="ml-muted-text">overfitting →</text>
          <path d={errLine("train")} className="ml-line ml-s1" />
          <path d={errLine("val")} className="ml-line ml-s2 ml-dashed" />
          {ERRORS.map((v, i) => (
            <g key={i}>
              <circle cx={ex(i + 1)} cy={ey(v.train)} r={3} className="ml-dot ml-s1" />
              <rect x={ex(i + 1) - 3} y={ey(v.val) - 3} width={6} height={6} className="ml-dot ml-s2" />
            </g>
          ))}
          <text x={ex(8.6)} y={ey(ERRORS[8]!.val) - 8} textAnchor="end" className="ml-muted-text">validation</text>
          <text x={ex(7.2)} y={ey(ERRORS[6]!.train) + 16} textAnchor="end" className="ml-muted-text">training</text>
        </svg>
      </div>
      <div className="ml-controls">
        <label>
          Polynomial degree <span className="ml-num">{deg}</span>
          <input type="range" min={1} max={9} step={1} value={deg} onChange={(ev) => setDeg(Number(ev.target.value))} />
        </label>
      </div>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>Degree <strong>{deg}</strong>: {label}</span>
          <span>Training error <strong className="ml-num">{fmtErr(e.train)}</strong></span>
          <span>Validation error <strong className="ml-num">{fmtErr(e.val)}</strong></span>
        </div>
        <p className="muted small">
          Slide the degree up. The curve passes closer to the filled training points every time, but past degree {BEST} it
          starts to miss the hollow validation points. At degree 9 it goes through all ten training points exactly.
        </p>
      </figcaption>
    </figure>
  );
}
