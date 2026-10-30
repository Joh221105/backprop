/**
 * Interactive stride and padding explorer: a 3 x 3 window on a 7 x 7 input.
 * Pick stride 1, 2 or 3 and padding 0 or 1, then step the window through its
 * positions. The output grid resizes and the size formula
 * floor((n + 2p - k) / s) + 1 is shown with the current numbers.
 */
import { type KeyboardEvent, useState } from "react";
import "./cnn.css";

const N = 7;
const K = 3;
const CELL = 32;

/** Output side length for input n, kernel k, padding p, stride s. */
const outputSize = (n: number, k: number, p: number, s: number) => Math.floor((n + 2 * p - k) / s) + 1;

export function StrideWidget() {
  const [stride, setStride] = useState(1);
  const [pad, setPad] = useState(0);
  const [step, setStep] = useState(0);

  const out = outputSize(N, K, pad, stride);
  const total = N + 2 * pad; // padded side length
  const last = out * out - 1;
  const s = Math.min(step, last);
  const oi = Math.floor(s / out);
  const oj = s % out;
  const leftover = (N + 2 * pad - K) % stride; // rows/cols the window never reaches

  const go = (v: number) => setStep(Math.max(0, Math.min(last, v)));
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: out, ArrowUp: -out };
    if (!(e.key in moves)) return;
    e.preventDefault();
    go(s + moves[e.key]!);
  };
  const radio = (name: string, values: number[], value: number, set: (v: number) => void) => (
    <fieldset className="cnn-radio">
      <legend>{name}</legend>
      {values.map((v) => (
        <label key={v}>
          <input
            type="radio"
            name={`cnn-stride-${name}`}
            checked={value === v}
            onChange={() => {
              set(v);
              setStep(0);
            }}
          />{" "}
          {v}
        </label>
      ))}
    </fieldset>
  );

  return (
    <figure className="widget cnn-stride">
      <div className="cnn-controls">
        {radio("Stride s", [1, 2, 3], stride, setStride)}
        {radio("Padding p", [0, 1], pad, setPad)}
      </div>
      <div className="cnn-row">
        <div className="cnn-panel">
          <div className="cnn-panel-title">
            Input {N} × {N}
            {pad ? `, padded to ${total} × ${total}` : ""}
          </div>
          <svg
            viewBox={`-2 -2 ${total * CELL + 4} ${total * CELL + 4}`}
            className="cnn-svg cnn-svg-input"
            role="img"
            tabIndex={0}
            onKeyDown={onKey}
            aria-label={`Input grid with the 3 by 3 window at position ${s + 1} of ${out * out}. Arrow keys move the window.`}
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
            <rect x={oj * stride * CELL} y={oi * stride * CELL} width={K * CELL} height={K * CELL} className="cnn-window" />
          </svg>
        </div>
        <div className="cnn-panel">
          <div className="cnn-panel-title">
            Output {out} × {out}
          </div>
          <svg viewBox={`-2 -2 ${out * CELL + 4} ${out * CELL + 4}`} className="cnn-svg" style={{ maxWidth: out * CELL + 4 }} role="img" aria-label={`Output grid, ${out} by ${out}.`}>
            {Array.from({ length: out * out }, (_, idx) => (
              <rect
                key={idx}
                x={(idx % out) * CELL}
                y={Math.floor(idx / out) * CELL}
                width={CELL}
                height={CELL}
                className={`cnn-cell${idx <= s ? " cnn-cell-done" : ""}${idx === s ? " cnn-cell-current" : ""}`}
              />
            ))}
          </svg>
        </div>
      </div>
      <div className="cnn-buttons">
        <button type="button" className="small-button" onClick={() => go(s - 1)} disabled={s === 0}>
          Back
        </button>
        <button type="button" className="small-button" onClick={() => go(s + 1)} disabled={s === last}>
          Next position
        </button>
        <button type="button" className="small-button" onClick={() => go(0)} disabled={s === 0}>
          Reset
        </button>
      </div>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span className="cnn-math">
            ⌊({N} + 2·{pad} − {K}) / {stride}⌋ + 1 = ⌊{N + 2 * pad - K}/{stride}⌋ + 1 = <strong>{out}</strong>
          </span>
          <span>
            Position {s + 1} of {out * out}
          </span>
        </div>
        {leftover > 0 && (
          <p className="small">
            ({N + 2 * pad - K}) / {stride} is not a whole number, so it rounds down: the last {leftover}{" "}
            {leftover === 1 ? "column (and row) is" : "columns (and rows) are"} never covered by the window.
          </p>
        )}
        <p className="muted small">
          Change the stride and padding, then step the window (buttons, or focus the input and use arrow keys). The window
          jumps s cells at a time, so a bigger stride gives a smaller output; padding adds a border of zeros (n = {N}, k ={" "}
          {K}).
        </p>
      </figcaption>
    </figure>
  );
}
