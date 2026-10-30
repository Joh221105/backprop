/**
 * Interactive learning-rate schedules on one chart: a shared linear warm-up,
 * then cosine, linear, inverse square root or step decay. Defaults match the
 * course's running numbers (10,000 steps, peak 0.001, 1,000-step warm-up).
 * Hover the chart (or focus it and use the arrow keys) to read every curve at a step.
 */
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import "./ml.css";

type Key = "cosine" | "linear" | "invsqrt" | "step";
type Cfg = { peak: number; warm: number; total: number };

// Shared warm-up: linear ramp from 0 to the peak over `warm` steps.
const warmup = (t: number, c: Cfg) => (c.warm > 0 && t < c.warm ? (c.peak * t) / c.warm : null);
const progress = (t: number, c: Cfg) => Math.min(1, Math.max(0, (t - c.warm) / (c.total - c.warm)));

const SCHEDULES: { key: Key; label: string; cls: string; dashed?: boolean; f: (t: number, c: Cfg) => number }[] = [
  { key: "cosine", label: "Cosine decay", cls: "ml-s1", f: (t, c) => warmup(t, c) ?? c.peak * 0.5 * (1 + Math.cos(Math.PI * progress(t, c))) },
  { key: "linear", label: "Linear decay", cls: "ml-s2", f: (t, c) => warmup(t, c) ?? c.peak * (1 - progress(t, c)) },
  {
    key: "invsqrt",
    label: "Inverse square root",
    cls: "ml-s3",
    // peak * sqrt(W / t) after warm-up; with no warm-up, W is taken as 1 step.
    f: (t, c) => warmup(t, c) ?? c.peak * Math.sqrt(Math.max(c.warm, 1) / Math.max(t, c.warm, 1)),
  },
  {
    key: "step",
    label: "Step decay (÷10 at 50% and 75%)",
    cls: "ml-s4",
    dashed: true,
    f: (t, c) => warmup(t, c) ?? (t < 0.5 * c.total ? c.peak : t < 0.75 * c.total ? c.peak / 10 : c.peak / 100),
  },
];

const PEAKS = [0.0001, 0.0003, 0.0005, 0.001, 0.002, 0.003];
const W = 560, H = 280;
const M = { l: 62, r: 14, t: 18, b: 38 };
const fmtLr = (v: number) => (v === 0 ? "0" : v < 0.0001 ? v.toExponential(1) : v.toPrecision(2).replace(/0+$/, "").replace(/\.$/, ""));

export function LearningRateScheduleWidget() {
  const [on, setOn] = useState<Record<Key, boolean>>({ cosine: true, linear: true, invsqrt: true, step: true });
  const [peakIdx, setPeakIdx] = useState(3);
  const [warm, setWarm] = useState(1000);
  const [total, setTotal] = useState(10000);
  const [cursor, setCursor] = useState(3250);
  const svg = useRef<SVGSVGElement>(null);
  const cfg: Cfg = { peak: PEAKS[peakIdx]!, warm: Math.min(warm, total - 1000), total };

  const x = (t: number) => M.l + (t / total) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - v / cfg.peak) * (H - M.t - M.b);
  const N = 500;
  const pathFor = (f: (t: number, c: Cfg) => number) =>
    Array.from({ length: N + 1 }, (_, i) => (total * i) / N)
      .concat(cfg.warm)
      .sort((a, b) => a - b)
      .map((t, i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(f(t, cfg)).toFixed(1)}`)
      .join("");

  const clampStep = (t: number) => Math.round(Math.min(total, Math.max(0, t)) / 50) * 50;
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    const box = svg.current.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setCursor(clampStep(((px - M.l) / (W - M.l - M.r)) * total));
  };
  const onKey = (e: KeyboardEvent) => {
    const big = e.shiftKey ? 1000 : 250;
    const d = { ArrowLeft: -big, ArrowRight: big, ArrowDown: -big, ArrowUp: big, Home: -1e9, End: 1e9 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    setCursor((c) => clampStep(c + d));
  };
  const t = Math.min(cursor, total);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * total);

  return (
    <figure className="widget">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="ml-svg ml-focusable" tabIndex={0} role="slider"
        aria-label="Learning rate against training step for the selected schedules. Use left and right arrow keys to move the step marker; hold Shift for bigger jumps."
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={t} aria-valuetext={`step ${t}`}
        onPointerMove={onMove} onPointerDown={onMove} onKeyDown={onKey}>
        {cfg.warm > 0 && (
          <>
            <rect x={x(0)} y={M.t} width={x(cfg.warm) - x(0)} height={H - M.t - M.b} className="ml-warmup-band" />
            <text x={x(cfg.warm / 2)} y={M.t + 14} textAnchor="middle" className="ml-muted-text">warm-up</text>
          </>
        )}
        <text x={(x(cfg.warm) + x(total)) / 2} y={M.t + 14} textAnchor="middle" className="ml-muted-text">decay phase</text>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={M.l} x2={W - M.r} y1={y(f * cfg.peak)} y2={y(f * cfg.peak)} className="ml-grid" />
            <text x={M.l - 6} y={y(f * cfg.peak) + 4} textAnchor="end" className="ml-tick">{fmtLr(f * cfg.peak)}</text>
          </g>
        ))}
        {ticks.map((s) => (
          <text key={s} x={x(s)} y={H - M.b + 15} textAnchor="middle" className="ml-tick">{s.toLocaleString("en-US")}</text>
        ))}
        <text x={W - M.r} y={H - 4} textAnchor="end" className="ml-muted-text">training step</text>
        <text x={M.l - 6} y={M.t - 6} textAnchor="end" className="ml-muted-text">LR</text>
        <line x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} className="ml-axis" />
        {SCHEDULES.filter((s) => on[s.key]).map((s) => (
          <path key={s.key} d={pathFor(s.f)} className={`ml-line ${s.cls}${s.dashed ? " ml-dashed" : ""}`} />
        ))}
        <line x1={x(t)} x2={x(t)} y1={M.t} y2={H - M.b} className="ml-hover-line" />
        {SCHEDULES.filter((s) => on[s.key]).map((s) => (
          <circle key={s.key} cx={x(t)} cy={y(s.f(t, cfg))} r={4} className={`ml-dot ${s.cls}`} />
        ))}
      </svg>

      <table className="ml-lr-table" aria-live="polite">
        <caption className="small muted">Values at step <strong className="ml-num">{t.toLocaleString("en-US")}</strong></caption>
        <tbody>
          {SCHEDULES.map((s) => (
            <tr key={s.key}>
              <td>
                <label style={{ display: "inline-flex", gap: "0.4rem", alignItems: "center", minHeight: 24 }}>
                  <input type="checkbox" checked={on[s.key]} onChange={(e) => setOn({ ...on, [s.key]: e.target.checked })} />
                  <span className={`ml-swatch ${s.cls}${s.dashed ? " ml-dashed" : ""}`} aria-hidden="true" />
                  {s.label}
                </label>
              </td>
              <td className="ml-num">{on[s.key] ? String(Number(s.f(t, cfg).toPrecision(2))) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-controls">
        <label>
          Warm-up <span className="ml-num">{cfg.warm.toLocaleString("en-US")}</span>
          <input type="range" min={0} max={3000} step={100} value={warm} onChange={(e) => setWarm(Number(e.target.value))} />
        </label>
        <label>
          Peak <span className="ml-num">{cfg.peak}</span>
          <input type="range" min={0} max={PEAKS.length - 1} step={1} value={peakIdx} aria-valuetext={`peak ${cfg.peak}`} onChange={(e) => setPeakIdx(Number(e.target.value))} />
        </label>
        <label>
          Total steps <span className="ml-num">{total.toLocaleString("en-US")}</span>
          <input type="range" min={5000} max={20000} step={1000} value={total} onChange={(e) => setTotal(Number(e.target.value))} />
        </label>
      </div>
      <figcaption>
        <p className="muted small">
          Move along the chart (or focus it and press the arrow keys) to compare the curves at one step. Cosine stays high
          longest, linear falls evenly, inverse square root drops fast and never reaches zero.
        </p>
      </figcaption>
    </figure>
  );
}
