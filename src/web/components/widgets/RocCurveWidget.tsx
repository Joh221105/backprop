/**
 * Interactive ROC and precision-recall curves for the disease-screen example
 * (serves roc-curve, and pr-curve via the second panel). A threshold slider,
 * or dragging the dot along the ROC curve, picks one threshold; a small
 * confusion matrix and TPR, FPR and precision update. The PR panel also shows
 * the same model with 9,500 healthy people: identical ROC, much lower precision.
 */
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import "./ml.css";
import { HEALTHY, SICK, aucOf, confusionAt, fmtRate, fpr, precision, recall, rocPoints } from "./mlScreening.ts";

const ROC = rocPoints();
const AUC = aucOf(ROC);
const CANDIDATES = Array.from({ length: 101 }, (_, i) => i / 100); // thresholds the controls can pick
const prPoints = (scale: number) =>
  ROC.slice(1).map((p) => {
    const c = confusionAt(p.t, scale);
    return { r: recall(c)!, p: precision(c)! };
  });
const PR_950 = prPoints(1);
const PR_9500 = prPoints(10);
const BASE_950 = SICK.length / (SICK.length + HEALTHY.length);
const BASE_9500 = SICK.length / (SICK.length + 10 * HEALTHY.length);

const S = 250, M = { l: 36, r: 10, t: 22, b: 34 };
const px = (v: number) => M.l + v * (S - M.l - M.r);
const py = (v: number) => M.t + (1 - v) * (S - M.t - M.b);
const pathOf = (pts: { x: number; y: number }[]) => pts.map((q, i) => `${i ? "L" : "M"}${px(q.x).toFixed(1)},${py(q.y).toFixed(1)}`).join("");

function Axes({ title, xLabel, yLabel }: { title: string; xLabel: string; yLabel: string }) {
  return (
    <>
      <text x={M.l} y={14} className="ml-title">{title}</text>
      <rect x={px(0)} y={py(1)} width={px(1) - px(0)} height={py(0) - py(1)} className="ml-plot-bg" />
      {[0.5].map((v) => (
        <g key={v}>
          <line x1={px(v)} x2={px(v)} y1={py(0)} y2={py(1)} className="ml-grid" />
          <line x1={px(0)} x2={px(1)} y1={py(v)} y2={py(v)} className="ml-grid" />
        </g>
      ))}
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <text x={px(v)} y={py(0) + 13} textAnchor="middle" className="ml-tick">{v}</text>
          <text x={px(0) - 4} y={py(v) + 4} textAnchor="end" className="ml-tick">{v}</text>
        </g>
      ))}
      <text x={px(1)} y={S - 4} textAnchor="end" className="ml-muted-text">{xLabel}</text>
      <text transform={`translate(10, ${py(0.5)}) rotate(-90)`} textAnchor="middle" className="ml-muted-text">{yLabel}</text>
    </>
  );
}

export function RocCurveWidget() {
  const [t, setT] = useState(0.5);
  const [dragging, setDragging] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const c = confusionAt(t);
  const c10 = confusionAt(t, 10);
  const tpr = recall(c)!, fp = fpr(c)!;
  const prec = precision(c), prec10 = precision(c10);

  // Dragging: choose the candidate threshold whose ROC point is nearest the pointer.
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svg.current) return;
    const box = svg.current.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * S, y = ((e.clientY - box.top) / box.height) * S;
    let best = t, bestD = Infinity;
    for (const cand of CANDIDATES) {
      const k = confusionAt(cand);
      const d = (px(fpr(k)!) - x) ** 2 + (py(recall(k)!) - y) ** 2;
      if (d < bestD) [best, bestD] = [cand, d];
    }
    setT(best);
  };
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowLeft: 0.01, ArrowDown: 0.01, ArrowRight: -0.01, ArrowUp: -0.01 }[e.key]; // moving right = more lenient
    if (d === undefined) return;
    e.preventDefault();
    setT((v) => Math.round(Math.min(1, Math.max(0, v + d)) * 100) / 100);
  };

  const area = `${pathOf(ROC.map((p) => ({ x: p.fpr, y: p.tpr })))} L${px(1)},${py(0)} L${px(0)},${py(0)} z`;

  return (
    <figure className="widget">
      <div className="ml-two-panel">
        <svg ref={svg} viewBox={`0 0 ${S} ${S}`} className="ml-svg" onPointerMove={onMove} onPointerUp={() => setDragging(false)} onPointerLeave={() => setDragging(false)}
          role="group" aria-label={`ROC curve, AUC ${AUC.toFixed(2)}. At threshold ${t.toFixed(2)}: TPR ${tpr.toFixed(2)}, FPR ${fp.toFixed(3)}.`}>
          <Axes title={`ROC curve (AUC ≈ ${AUC.toFixed(2)})`} xLabel="false positive rate" yLabel="true positive rate" />
          <path d={area} className="ml-auc-area" />
          <line x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} className="ml-diagonal" />
          <text x={px(0.62)} y={py(0.5)} className="ml-muted-text">random</text>
          <path d={pathOf(ROC.map((p) => ({ x: p.fpr, y: p.tpr })))} className="ml-line ml-s1" />
          <circle cx={px(fp)} cy={py(tpr)} r={8} className="ml-roc-dot ml-focusable" tabIndex={0} role="slider"
            aria-label="Threshold point on the ROC curve. Arrow keys move it." aria-valuemin={0} aria-valuemax={1} aria-valuenow={t} aria-valuetext={`threshold ${t.toFixed(2)}`}
            onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); setDragging(true); }} onKeyDown={onKey} />
        </svg>
        <svg viewBox={`0 0 ${S} ${S}`} className="ml-svg" role="img"
          aria-label={`Precision-recall curves for the same model with 950 and with 9,500 healthy people. At threshold ${t.toFixed(2)}, precision is ${fmtRate(prec)} and ${fmtRate(prec10, 3)}.`}>
          <Axes title="Precision-recall curve" xLabel="recall" yLabel="precision" />
          <line x1={px(0)} x2={px(1)} y1={py(BASE_950)} y2={py(BASE_950)} className="ml-diagonal" />
          <line x1={px(0)} x2={px(1)} y1={py(BASE_9500)} y2={py(BASE_9500)} className="ml-diagonal" />
          <path d={pathOf(PR_950.map((q) => ({ x: q.r, y: q.p })))} className="ml-line ml-s1" />
          <path d={pathOf(PR_9500.map((q) => ({ x: q.r, y: q.p })))} className="ml-line ml-s2 ml-dashed" />
          <text x={px(0.98)} y={py(0.62)} textAnchor="end" className="ml-muted-text">950 healthy</text>
          <text x={px(0.3)} y={py(0.46)} className="ml-muted-text">9,500 healthy</text>
          {prec !== null && <circle cx={px(tpr)} cy={py(prec)} r={5} className="ml-roc-dot" />}
          {prec10 !== null && <circle cx={px(tpr)} cy={py(prec10)} r={5} className="ml-roc-dot" />}
        </svg>
      </div>
      <div className="ml-controls">
        <label>
          Threshold <span className="ml-num">{t.toFixed(2)}</span>
          <input type="range" min={0} max={1} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} />
        </label>
      </div>
      <div aria-live="polite">
        <div className="widget-readout">
          <span>TPR = {c.tp}/50 = <strong className="ml-num">{tpr.toFixed(2)}</strong></span>
          <span>FPR = {c.fp}/950 = <strong className="ml-num">{fp.toFixed(3)}</strong></span>
          <span>Precision: <strong className="ml-num">{fmtRate(prec)}</strong> (950 healthy), <strong className="ml-num">{fmtRate(prec10, 3)}</strong> (9,500)</span>
        </div>
        <table className="ml-cm">
          <thead><tr><th scope="col"></th><th scope="col">flagged</th><th scope="col">not flagged</th></tr></thead>
          <tbody>
            <tr><th scope="row">sick (50)</th><td className="ml-cm-good">TP <strong className="ml-num">{c.tp}</strong></td><td className="ml-cm-bad">FN <strong className="ml-num">{c.fn}</strong></td></tr>
            <tr><th scope="row">healthy (950)</th><td className="ml-cm-bad">FP <strong className="ml-num">{c.fp}</strong></td><td className="ml-cm-good">TN <strong className="ml-num">{c.tn}</strong></td></tr>
          </tbody>
        </table>
      </div>
      <figcaption>
        <p className="muted small">
          Drag the dot along the ROC curve or use the slider. Thresholds 0.8, 0.5 and 0.2 land on (0.011, 0.50), (0.063,
          0.80) and (0.211, 0.96). Ten times more healthy people leaves the ROC curve unchanged but drags precision down
          (dashed lines: no-skill precision {BASE_950.toFixed(2)} and {BASE_9500.toFixed(4)}).
        </p>
      </figcaption>
    </figure>
  );
}
