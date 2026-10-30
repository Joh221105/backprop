/**
 * Interactive decision threshold on the disease-screen example (serves
 * decision-threshold, precision-metric, recall-metric and confusion-matrix).
 * Two histograms of model scores (sick and healthy, each as a share of its own
 * group); everything at or above the threshold is flagged. The confusion
 * matrix and precision, recall and F1 update live. At the default 0.5 it shows
 * the course's TP 40, FP 60, FN 10, TN 890.
 */
import { useState } from "react";
import "./ml.css";
import { HEALTHY, HEALTHY_BINS, SICK, SICK_BINS, confusionAt, f1, fmtRate, precision, recall } from "./mlScreening.ts";

const W = 560, H = 210, M = { l: 44, r: 12, t: 16, b: 34 };
const sx = (v: number) => M.l + v * (W - M.l - M.r);
const share = (bins: number[], total: number) => bins.map((n) => n / total);
const SICK_SHARE = share(SICK_BINS, SICK.length);
const HEALTHY_SHARE = share(HEALTHY_BINS, HEALTHY.length);
const YMAX = 0.45;
const sy = (v: number) => M.t + (1 - v / YMAX) * (H - M.t - M.b);

function MetricBar({ name, value, frac }: { name: string; value: number | null; frac: string }) {
  return (
    <div className="ml-metric-row">
      <span>{name}</span>
      <span className="ml-metric-track" aria-hidden="true">
        <span className="ml-metric-fill" style={{ display: "block", width: `${(value ?? 0) * 100}%` }} />
      </span>
      <span className="ml-num">{fmtRate(value)} {frac}</span>
    </div>
  );
}

export function ThresholdWidget() {
  const [t, setT] = useState(0.5);
  const c = confusionAt(t);
  const p = precision(c), r = recall(c), f = f1(c);
  const barW = (W - M.l - M.r) / 10 / 2 - 3;

  return (
    <figure className="widget">
      <svg viewBox={`0 0 ${W} ${H}`} className="ml-svg" role="img"
        aria-label={`Histograms of model scores for 50 sick and 950 healthy people. Threshold at ${t.toFixed(2)}: ${c.tp + c.fp} people flagged.`}>
        <rect x={sx(t)} y={M.t} width={sx(1) - sx(t)} height={H - M.t - M.b} className="ml-flag-zone" />
        <text x={sx(1) - 4} y={M.t + 12} textAnchor="end" className="ml-muted-text">flagged →</text>
        {[0, 0.2, 0.4].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} className="ml-grid" />
            <text x={M.l - 5} y={sy(v) + 4} textAnchor="end" className="ml-tick">{v * 100}%</text>
          </g>
        ))}
        {HEALTHY_SHARE.map((v, b) => (
          <g key={b}>
            <rect x={sx(b / 10) + 2} y={sy(v)} width={barW} height={sy(0) - sy(v)} className="ml-bar-neg" />
            <rect x={sx(b / 10) + 4 + barW} y={sy(SICK_SHARE[b]!)} width={barW} height={sy(0) - sy(SICK_SHARE[b]!)} className="ml-bar-pos" />
          </g>
        ))}
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => <text key={v} x={sx(v)} y={H - M.b + 14} textAnchor="middle" className="ml-tick">{v}</text>)}
        <text x={W - M.r} y={H - 3} textAnchor="end" className="ml-muted-text">model score</text>
        <text x={M.l} y={H - 3} className="ml-muted-text">bars: share of each group (left healthy, right sick)</text>
        <line x1={sx(t)} x2={sx(t)} y1={M.t - 4} y2={sy(0)} className="ml-threshold-line" />
        <text x={sx(t)} y={M.t - 6} textAnchor={t > 0.85 ? "end" : t < 0.15 ? "start" : "middle"} className="ml-title">t = {t.toFixed(2)}</text>
      </svg>
      <div className="ml-controls">
        <label>
          Threshold <span className="ml-num">{t.toFixed(2)}</span>
          <input type="range" min={0} max={1} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <span className="small muted"><span className="ml-swatch ml-s1" aria-hidden="true" />healthy (950) <span className="ml-swatch ml-s4" aria-hidden="true" />sick (50)</span>
      </div>
      <div aria-live="polite">
        <table className="ml-cm">
          <caption className="small muted">Confusion matrix at threshold {t.toFixed(2)}</caption>
          <thead>
            <tr><th scope="col"></th><th scope="col">predicted sick</th><th scope="col">predicted healthy</th><th scope="col" className="ml-cm-sum">total</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">actually sick</th>
              <td className="ml-cm-good">TP <strong className="ml-num">{c.tp}</strong></td>
              <td className="ml-cm-bad">FN <strong className="ml-num">{c.fn}</strong></td>
              <td className="ml-cm-sum ml-num">{c.tp + c.fn}</td>
            </tr>
            <tr>
              <th scope="row">actually healthy</th>
              <td className="ml-cm-bad">FP <strong className="ml-num">{c.fp}</strong></td>
              <td className="ml-cm-good">TN <strong className="ml-num">{c.tn}</strong></td>
              <td className="ml-cm-sum ml-num">{c.fp + c.tn}</td>
            </tr>
            <tr>
              <th scope="row" className="ml-cm-sum">total</th>
              <td className="ml-cm-sum ml-num">{c.tp + c.fp}</td>
              <td className="ml-cm-sum ml-num">{c.fn + c.tn}</td>
              <td className="ml-cm-sum ml-num">{c.tp + c.fp + c.fn + c.tn}</td>
            </tr>
          </tbody>
        </table>
        <div className="ml-metric-bars">
          <MetricBar name="Precision" value={p} frac={`(${c.tp}/${c.tp + c.fp})`} />
          <MetricBar name="Recall" value={r} frac={`(${c.tp}/${c.tp + c.fn})`} />
          <MetricBar name="F1" value={f} frac="" />
        </div>
      </div>
      <figcaption>
        <p className="muted small">
          Drag the threshold. Lower it and recall climbs while false positives pile up; raise it and precision usually
          rises while more sick people are missed. Try 0.2, 0.5 and 0.8.
        </p>
      </figcaption>
    </figure>
  );
}
