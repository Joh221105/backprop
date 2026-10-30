/**
 * Interactive visual for attention: pick a query token and see its softmax
 * weights over every token as line thickness and numbers, with the full
 * computation (dot-product scores, scaling, softmax, weighted sum of values)
 * in a table. The vectors are made up but fixed, so the numbers are consistent.
 */
import { type KeyboardEvent, useState } from "react";
import "./sys.css";

const TOKENS = ["the", "animal", "didn't", "cross", "because", "it"];
const D_K = 4;
// Made-up query, key and value vectors (one row per token).
const Q = [
  [0.5, 0, 0.5, 1],
  [0.5, 1, 0, 0.5],
  [0, 0.5, 0, 1],
  [1, 1, 0, 0],
  [0, 1, 0.5, 0.5],
  [1.5, 0.3, 0, 1],
];
const K = [
  [0.2, 0, 0.5, 0],
  [1.5, 0.5, 0, 1],
  [0, 1.2, 0.3, 0],
  [0.3, 1, 0, 0.5],
  [0, 0.3, 1, 0],
  [1, 0, 0.2, 0.6],
];
const V = [
  [0.1, 0.1],
  [1, 0],
  [0, 1],
  [0.2, 0.8],
  [0.3, 0.3],
  [0.5, 0.5],
];

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
function softmax(z: number[]): number[] {
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const total = e.reduce((s, x) => s + x, 0);
  return e.map((x) => x / total);
}

const W = 300;
const ROW = 40;
const H = TOKENS.length * ROW + 30;
const rowY = (i: number) => 34 + i * ROW;

export function AttentionWidget() {
  const [query, setQuery] = useState(5);
  const [scaled, setScaled] = useState(true);

  const scores = K.map((k) => dot(Q[query]!, k));
  const used = scaled ? scores.map((s) => s / Math.sqrt(D_K)) : scores;
  const weights = softmax(used);
  const output = [0, 1].map((d) => weights.reduce((s, w, j) => s + w * V[j]![d]!, 0));
  const sum = weights.reduce((s, w) => s + w, 0);

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (query + step + TOKENS.length) % TOKENS.length;
    setQuery(next);
    (e.currentTarget.parentElement?.querySelectorAll<SVGGElement>(".sys-att-token")[next])?.focus();
  };

  return (
    <figure className="widget">
      <svg viewBox={`0 0 ${W} ${H}`} className="sys-svg" style={{ maxWidth: 360 }} aria-label={`Attention weights from the query "${TOKENS[query]}" to every token`}>
        <text x={50} y={16} textAnchor="middle" className="sys-sub">query</text>
        <text x={W - 70} y={16} textAnchor="middle" className="sys-sub">keys · weight</text>
        {weights.map((w, j) => (
          <path
            key={j}
            className="sys-att-line"
            d={`M95,${rowY(query)} C150,${rowY(query)} 150,${rowY(j)} 195,${rowY(j)}`}
            strokeWidth={0.75 + w * 14}
            strokeOpacity={0.25 + w * 0.75}
          />
        ))}
        <g role="radiogroup" aria-label="Choose the query token">
          {TOKENS.map((t, i) => (
            <g
              key={t}
              className="sys-att-token"
              role="radio"
              aria-checked={i === query}
              aria-label={t}
              tabIndex={i === query ? 0 : -1}
              onClick={() => setQuery(i)}
              onKeyDown={onKey}
            >
              <rect x={5} y={rowY(i) - 14} width={90} height={28} rx={6} />
              <text x={50} y={rowY(i) + 4.5} textAnchor="middle" className="sys-label">{t}</text>
            </g>
          ))}
        </g>
        {TOKENS.map((t, j) => (
          <g key={t}>
            <rect x={195} y={rowY(j) - 13} width={66} height={26} rx={6} className="sys-box" />
            <text x={228} y={rowY(j) + 4.5} textAnchor="middle" className="sys-label">{t}</text>
            <text x={266} y={rowY(j) + 4.5} className="sys-label-strong">{weights[j]!.toFixed(2)}</text>
          </g>
        ))}
      </svg>
      <figcaption>
        <div className="sys-controls">
          <label>
            <input type="checkbox" checked={scaled} onChange={(e) => setScaled(e.target.checked)} />
            Divide scores by √d<sub>k</sub> = √{D_K} = 2
          </label>
        </div>
        <div className="sys-table-wrap" aria-live="polite">
          <table className="sys-table">
            <caption className="sr-only">Attention computation for the query {TOKENS[query]}</caption>
            <thead>
              <tr>
                <th scope="col">key</th>
                <th scope="col">score q·k</th>
                <th scope="col">{scaled ? "÷ 2" : "unscaled"}</th>
                <th scope="col">weight</th>
              </tr>
            </thead>
            <tbody>
              {TOKENS.map((t, j) => (
                <tr key={t}>
                  <td>{t}</td>
                  <td>{scores[j]!.toFixed(2)}</td>
                  <td>{used[j]!.toFixed(3)}</td>
                  <td>{weights[j]!.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>sum of weights</td>
                <td>{sum.toFixed(3)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="small" style={{ textAlign: "center", margin: "0.4rem 0 0" }}>
            Output for "{TOKENS[query]}" = Σ weight × value = <strong>({output[0]!.toFixed(2)}, {output[1]!.toFixed(2)})</strong>
          </p>
        </div>
        <p className="muted small sys-caption">
          Click a query word (or focus one and use the arrow keys). Thicker lines mean more weight. Untick the scaling box
          to see the weights sharpen. Vectors are made up (d<sub>k</sub> = 4, values have 2 entries); in a real model they
          are learned.
        </p>
      </figcaption>
    </figure>
  );
}
