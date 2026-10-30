/**
 * Static diagram: valid vs same padding for a 3 x 3 kernel on a 5 x 5 input.
 * Valid: no border, the kernel sits in the corner, the output is 3 x 3.
 * Same: a ring of zeros makes the input 7 x 7, the kernel is centred on the
 * original corner pixel, and the output stays 5 x 5.
 */
import "./cnn.css";

const N = 5;
const K = 3;
const CELL = 28;
const GAP = 44;

const outputSize = (n: number, k: number, p: number) => n + 2 * p - k + 1;

function Panel({ pad, title }: { pad: number; title: string }) {
  const total = N + 2 * pad;
  const out = outputSize(N, K, pad);
  const inW = total * CELL;
  const outX = inW + GAP;
  const outY = ((total - out) * CELL) / 2;
  const width = outX + out * CELL;
  return (
    <div className="cnn-panel">
      <div className="cnn-panel-title">{title}</div>
      <svg
        viewBox={`-2 -2 ${width + 4} ${inW + 4}`}
        className="cnn-svg"
        style={{ maxWidth: width + 4 }}
        role="img"
        aria-label={`${title}: a ${N} by ${N} input${pad ? `, padded with a ring of zeros to ${total} by ${total}` : ""}, a 3 by 3 kernel in the top-left corner, giving a ${out} by ${out} output.`}
      >
        {Array.from({ length: total * total }, (_, idx) => {
          const i = Math.floor(idx / total);
          const j = idx % total;
          const isPad = i < pad || j < pad || i >= total - pad || j >= total - pad;
          return (
            <g key={idx}>
              <rect x={j * CELL} y={i * CELL} width={CELL} height={CELL} className={isPad ? "cnn-cell cnn-pad" : "cnn-cell"} />
              {isPad && (
                <text x={j * CELL + CELL / 2} y={i * CELL + CELL / 2 + 5} className="cnn-num cnn-num-muted">
                  0
                </text>
              )}
            </g>
          );
        })}
        {/* the original top-left pixel, which the kernel is centred on in the "same" case */}
        <circle cx={pad * CELL + CELL / 2} cy={pad * CELL + CELL / 2} r={5} className="cnn-dot" />
        <rect x={0} y={0} width={K * CELL} height={K * CELL} className="cnn-window" />
        <line x1={inW + 8} y1={inW / 2} x2={outX - 10} y2={inW / 2} className="cnn-arrow" markerEnd="url(#cnn-pad-head)" />
        {Array.from({ length: out * out }, (_, idx) => (
          <rect
            key={idx}
            x={outX + (idx % out) * CELL}
            y={outY + Math.floor(idx / out) * CELL}
            width={CELL}
            height={CELL}
            className={`cnn-cell cnn-cell-done${idx === 0 ? " cnn-cell-current" : ""}`}
          />
        ))}
      </svg>
      <p className="cnn-math">
        ({N} + 2·{pad} − {K}) / 1 + 1 = <strong>{out}</strong> → {out} × {out}
      </p>
    </div>
  );
}

export function PaddingDiagram() {
  return (
    <figure className="widget cnn-padding">
      <svg width="0" height="0" className="cnn-defs" aria-hidden="true">
        <defs>
          <marker id="cnn-pad-head" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" className="cnn-arrow-head" />
          </marker>
        </defs>
      </svg>
      <div className="cnn-row">
        <Panel pad={0} title="Valid (p = 0)" />
        <Panel pad={1} title="Same (p = 1)" />
      </div>
      <figcaption>
        <p className="muted small">
          Outlined: the 3 × 3 kernel at its first position and the output cell it produces. Dot: the original top-left
          pixel. Without padding the kernel can never centre on a border pixel, so the output shrinks; a ring of zeros
          lets it, and the output keeps the input's size.
        </p>
      </figcaption>
    </figure>
  );
}
