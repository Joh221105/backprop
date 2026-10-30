/**
 * Residual block, forward and backward. Left: x goes through F (weight layer,
 * ReLU, weight layer) while a shortcut carries x around; they meet at "+" to
 * give y = x + F(x). Right: a gradient of 0.8 arriving at "+" splits; the
 * shortcut passes it at full strength. A slider stacks n such blocks and
 * compares the gradient reaching the first layer with and without shortcuts.
 */
import { useId, useState } from "react";
import "./det.css";

const GRAD_IN = 0.8; // gradient arriving at the block's output
const F_DERIV = 0.01; // the block's own (tiny) derivative, as in the course example

/** Gradient reaching the input after n blocks: plain y = F(x) vs residual y = x + F(x). */
const plainGrad = (n: number) => GRAD_IN * F_DERIV ** n;
const residualGrad = (n: number) => GRAD_IN * (1 + F_DERIV) ** n;

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 0.008 -> "0.008"; 8e-21 -> "8.0 × 10⁻²¹". */
function fmt(v: number): string {
  if (v >= 0.001) return Number(v.toPrecision(3)).toString();
  const [m, e] = v.toExponential(1).split("e");
  return `${m} × 10${[...String(Number(e))].map((c) => SUP[c] ?? c).join("")}`;
}

export function ResidualConnectionWidget() {
  const [depth, setDepth] = useState(1);
  const sliderId = useId();
  const plain = plainGrad(depth);
  const resid = residualGrad(depth);

  return (
    <figure className="widget det">
      <div className="det-panels">
        <svg viewBox="0 0 300 310" className="det-svg" role="img" aria-label="Forward pass: x goes through weight layer, ReLU, weight layer, which compute F(x), while an identity shortcut carries x around them. They meet at a plus sign: y = x + F(x), followed by a ReLU.">
          <defs>
            <marker id="det-res-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="det-arrowhead" />
            </marker>
          </defs>
          <text x={150} y={16} className="det-label det-strong" textAnchor="middle">forward</text>
          <text x={150} y={38} className="det-label det-strong" textAnchor="middle">x</text>
          <line x1={150} y1={44} x2={150} y2={62} className="det-arrow" markerEnd="url(#det-res-head)" />
          {[
            { y: 64, label: "weight layer", w: 120 },
            { y: 104, label: "ReLU", w: 70 },
            { y: 144, label: "weight layer", w: 120 },
          ].map((b, i) => (
            <g key={i}>
              <rect x={150 - b.w / 2} y={b.y} width={b.w} height={24} rx={4} className="det-res-layer" />
              <text x={150} y={b.y + 16} className="det-label" textAnchor="middle">{b.label}</text>
              {i < 2 && <line x1={150} y1={b.y + 25} x2={150} y2={b.y + 38} className="det-arrow" markerEnd="url(#det-res-head)" />}
            </g>
          ))}
          <path d="M80,64 h-8 v104 h8" className="det-bracket" />
          <text x={66} y={120} className="det-label det-strong" textAnchor="end">F(x)</text>
          <line x1={150} y1={169} x2={150} y2={196} className="det-arrow" markerEnd="url(#det-res-head)" />
          {/* Identity shortcut around F. */}
          <path d="M150,52 H262 Q272,52 272,62 V200 Q272,210 262,210 H166" className="det-arrow det-shortcut" markerEnd="url(#det-res-head)" />
          <text x={266} y={120} className="det-label" textAnchor="end">identity: x</text>
          <circle cx={150} cy={210} r={12} className="det-merge" />
          <text x={150} y={215} className="det-merge-text" textAnchor="middle">+</text>
          <text x={170} y={232} className="det-label">y = x + F(x)</text>
          <line x1={150} y1={223} x2={150} y2={244} className="det-arrow" markerEnd="url(#det-res-head)" />
          <rect x={115} y={246} width={70} height={24} rx={4} className="det-res-layer" />
          <text x={150} y={262} className="det-label" textAnchor="middle">ReLU</text>
          <line x1={150} y1={271} x2={150} y2={292} className="det-arrow" markerEnd="url(#det-res-head)" />
          <text x={160} y={302} className="det-label">output</text>
        </svg>

        <svg viewBox="0 0 300 310" className="det-svg" role="img" aria-label={`Backward pass: a gradient of ${GRAD_IN} arrives at the plus sign. The shortcut passes ${GRAD_IN} straight back; the path through F passes ${GRAD_IN} times ${F_DERIV} = ${fmt(GRAD_IN * F_DERIV)}. The block's input receives ${fmt(residualGrad(1))}, compared with ${fmt(plainGrad(1))} for a plain layer.`}>
          <defs>
            <marker id="det-grad-head" markerUnits="userSpaceOnUse" markerWidth="16" markerHeight="16" refX="3" refY="8" orient="auto">
              <path d="M0,0 L14,8 L0,16 z" className="det-grad-headpath" />
            </marker>
          </defs>
          <text x={150} y={16} className="det-label det-strong" textAnchor="middle">backward (gradients flow up)</text>
          <text x={150} y={38} className="det-label det-strong" textAnchor="middle">x receives {GRAD_IN} + {fmt(GRAD_IN * F_DERIV)} = {fmt(residualGrad(1))}</text>
          {/* Thin arrow through F, thick arrow along the shortcut: width ~ gradient size. */}
          <rect x={90} y={104} width={120} height={64} rx={4} className="det-res-layer" />
          <text x={150} y={132} className="det-label" textAnchor="middle">F</text>
          <text x={150} y={148} className="det-label" textAnchor="middle">derivative {F_DERIV}</text>
          <line x1={150} y1={196} x2={150} y2={180} className="det-grad" strokeWidth={1.5} markerEnd="url(#det-grad-head)" />
          <line x1={150} y1={102} x2={150} y2={60} className="det-grad" strokeWidth={1.5} markerEnd="url(#det-grad-head)" />
          <text x={144} y={84} className="det-label" textAnchor="end">× {F_DERIV} → {fmt(GRAD_IN * F_DERIV)}</text>
          <path d="M162,210 H252 Q262,210 262,200 V62 Q262,52 252,52 H172" className="det-grad det-grad-shortcut" strokeWidth={10} markerEnd="url(#det-grad-head)" />
          <text x={250} y={94} className="det-label" textAnchor="end">× 1 → {GRAD_IN}</text>
          <circle cx={150} cy={210} r={12} className="det-merge" />
          <text x={150} y={215} className="det-merge-text" textAnchor="middle">+</text>
          <line x1={150} y1={272} x2={150} y2={235} className="det-grad" strokeWidth={8} markerEnd="url(#det-grad-head)" />
          <text x={160} y={258} className="det-label">{GRAD_IN} from the loss</text>
          <text x={150} y={298} className="det-label" textAnchor="middle">a plain layer passes back only {fmt(plainGrad(1))}</text>
        </svg>
      </div>
      <figcaption>
        <label htmlFor={sliderId} className="det-slider">
          Stack of blocks: <strong>{depth}</strong>
          <input id={sliderId} type="range" min={1} max={20} value={depth} onChange={(e) => setDepth(Number(e.target.value))} />
        </label>
        <div className="det-bars" aria-live="polite">
          <div className="det-bar-row">
            <span className="det-bar-label">With shortcuts: 0.8 × 1.01<sup>{depth}</sup> = <strong>{fmt(resid)}</strong></span>
            <span className="det-bar"><span className="det-bar-fill is-resid" style={{ width: `${Math.min(100, resid * 100)}%` }} /></span>
          </div>
          <div className="det-bar-row">
            <span className="det-bar-label">Plain: 0.8 × 0.01<sup>{depth}</sup> = <strong>{fmt(plain)}</strong></span>
            <span className="det-bar"><span className="det-bar-fill is-plain" style={{ width: `${Math.min(100, plain * 100)}%` }} /></span>
          </div>
        </div>
        <p className="muted small">
          Arrow thickness shows gradient size. Drag the slider to stack more blocks (each with derivative {F_DERIV}): the
          gradient reaching the first layer stays near 1 with shortcuts and vanishes without them. Bars are on a 0 to 1
          scale.
        </p>
      </figcaption>
    </figure>
  );
}
