/**
 * Interactive convolution stepper (serves both image convolution in Module 14
 * and CNN convolution in Module 16). A 3 x 3 kernel slides over a 7 x 7 input;
 * at each position the nine products and their sum are shown and the matching
 * output cell fills in. Computes cross-correlation (no kernel flip), like CNN
 * libraries and OpenCV's filter2D; a toggle applies the 180-degree flip of
 * true convolution so the learner can compare.
 */
import { type KeyboardEvent, useEffect, useState } from "react";
import "./cnn.css";

const INPUT: number[][] = [
  [1, 1, 1, 8, 8, 8, 8],
  [1, 1, 1, 8, 8, 8, 8],
  [1, 1, 1, 8, 8, 8, 8],
  [1, 1, 1, 8, 8, 8, 8],
  [1, 1, 1, 1, 1, 1, 1],
  [1, 9, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1],
];
const N = INPUT.length;
const K = 3;
const OUT = N - K + 1; // valid positions per side
const CELL = 40;

type Preset = { id: string; label: string; weights: number[]; divisor: number };
const PRESETS: Preset[] = [
  { id: "vertical", label: "Vertical edge", weights: [1, 0, -1, 1, 0, -1, 1, 0, -1], divisor: 1 },
  { id: "horizontal", label: "Horizontal edge", weights: [1, 1, 1, 0, 0, 0, -1, -1, -1], divisor: 1 },
  { id: "sobel-x", label: "Sobel-x", weights: [-1, 0, 1, -2, 0, 2, -1, 0, 1], divisor: 1 },
  { id: "box", label: "Box blur (÷ 9)", weights: [1, 1, 1, 1, 1, 1, 1, 1, 1], divisor: 9 },
  { id: "gaussian", label: "Gaussian blur (÷ 16)", weights: [1, 2, 1, 2, 4, 2, 1, 2, 1], divisor: 16 },
  { id: "sharpen", label: "Sharpen", weights: [0, -1, 0, -1, 5, -1, 0, -1, 0], divisor: 1 },
  { id: "identity", label: "Identity", weights: [0, 0, 0, 0, 1, 0, 0, 0, 0], divisor: 1 },
];

/** Rotating a 3 x 3 kernel by 180 degrees reverses its row-major list. */
const flip = (w: number[]) => [...w].reverse();

/** Cross-correlation at output (i, j): products of kernel and patch, their sum, and sum / divisor. */
function correlateAt(w: number[], divisor: number, i: number, j: number) {
  const products: { w: number; x: number }[] = [];
  for (let m = 0; m < K; m++) for (let n = 0; n < K; n++) products.push({ w: w[m * K + n]!, x: INPUT[i + m]![j + n]! });
  const sum = products.reduce((s, p) => s + p.w * p.x, 0);
  return { products, sum, value: sum / divisor };
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));
const num = (s: string) => (Number.isFinite(Number(s)) && s.trim() !== "" ? Number(s) : 0);

export function ConvolutionWidget() {
  const [presetId, setPresetId] = useState("vertical");
  const [weights, setWeights] = useState<string[]>(PRESETS[0]!.weights.map(String));
  const [divisor, setDivisor] = useState("1");
  const [flipped, setFlipped] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const raw = weights.map(num);
  const w = flipped ? flip(raw) : raw;
  const div = num(divisor) || 1;
  const last = OUT * OUT - 1;
  const row = Math.floor(step / OUT);
  const col = step % OUT;
  const current = correlateAt(w, div, row, col);
  const outputs = Array.from({ length: OUT * OUT }, (_, s) => correlateAt(w, div, Math.floor(s / OUT), s % OUT).value);
  const scale = Math.max(1, ...outputs.map(Math.abs));

  useEffect(() => {
    if (!playing) return;
    if (step >= last) return setPlaying(false);
    const t = setTimeout(() => setStep((s) => s + 1), 700);
    return () => clearTimeout(t);
  }, [playing, step, last]);

  const go = (s: number) => setStep(Math.max(0, Math.min(last, s)));
  const choosePreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    setPresetId(id);
    if (p) {
      setWeights(p.weights.map(String));
      setDivisor(String(p.divisor));
    }
  };
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: OUT, ArrowUp: -OUT };
    if (e.key in moves) go(step + moves[e.key]!);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else return;
    e.preventDefault();
  };

  const outFill = (v: number) => {
    const p = Math.round((Math.abs(v) / scale) * 45);
    return `color-mix(in oklab, var(${v < 0 ? "--status-learning" : "--accent"}) ${p}%, var(--surface))`;
  };

  return (
    <figure className="widget cnn-conv">
      <div className="cnn-row">
        <div className="cnn-panel">
          <div className="cnn-panel-title">Input (7 × 7)</div>
          <svg
            viewBox={`-2 -2 ${N * CELL + 4} ${N * CELL + 4}`}
            className="cnn-svg cnn-svg-input"
            role="img"
            tabIndex={0}
            onKeyDown={onKey}
            aria-label={`7 by 7 input grid. The 3 by 3 window is at rows ${row + 1} to ${row + 3}, columns ${col + 1} to ${col + 3}. Arrow keys move the window.`}
          >
            {INPUT.map((r, i) =>
              r.map((x, j) => {
                const inWin = i >= row && i < row + K && j >= col && j < col + K;
                return (
                  <g key={`${i}-${j}`}>
                    <rect
                      x={j * CELL}
                      y={i * CELL}
                      width={CELL}
                      height={CELL}
                      className="cnn-cell"
                      style={{ fill: `color-mix(in oklab, var(--muted) ${Math.round((x / 9) * 30)}%, var(--surface))` }}
                    />
                    <text x={j * CELL + CELL / 2} y={i * CELL + CELL / 2 + (inWin ? 9 : 5)} className="cnn-num">
                      {x}
                    </text>
                    {inWin && (
                      <text x={j * CELL + 3} y={i * CELL + 13} className="cnn-weight">
                        ×{fmt(w[(i - row) * K + (j - col)]!)}
                      </text>
                    )}
                  </g>
                );
              }),
            )}
            <rect x={col * CELL} y={row * CELL} width={K * CELL} height={K * CELL} className="cnn-window" />
          </svg>
        </div>
        <div className="cnn-panel">
          <div className="cnn-panel-title">Output (5 × 5)</div>
          <svg
            viewBox={`-2 -2 ${OUT * CELL + 4} ${OUT * CELL + 4}`}
            className="cnn-svg cnn-svg-output"
            role="img"
            aria-label={`5 by 5 output grid, ${step + 1} of 25 cells computed.`}
          >
            {outputs.map((v, s) => {
              const i = Math.floor(s / OUT);
              const j = s % OUT;
              const done = s <= step;
              return (
                <g key={s} onClick={() => go(s)} className="cnn-clickable">
                  <rect
                    x={j * CELL}
                    y={i * CELL}
                    width={CELL}
                    height={CELL}
                    className={`cnn-cell${s === step ? " cnn-cell-current" : ""}`}
                    style={done ? { fill: outFill(v) } : undefined}
                  />
                  {done && (
                    <text x={j * CELL + CELL / 2} y={i * CELL + CELL / 2 + 5} className="cnn-num cnn-num-small">
                      {fmt(Math.round(v * 10) / 10)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="cnn-controls">
        <label>
          Kernel{" "}
          <select value={presetId} onChange={(e) => choosePreset(e.target.value)}>
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value="custom">Custom (edited)</option>
          </select>
        </label>
        <div className="cnn-kernel" role="group" aria-label="Kernel weights, editable">
          {weights.map((v, idx) => (
            <input
              key={idx}
              type="number"
              step="any"
              value={v}
              aria-label={`Kernel row ${Math.floor(idx / K) + 1}, column ${(idx % K) + 1}`}
              onChange={(e) => {
                setWeights((ws) => ws.map((old, k) => (k === idx ? e.target.value : old)));
                setPresetId("custom");
              }}
            />
          ))}
        </div>
        <label>
          ÷{" "}
          <input
            type="number"
            min={1}
            step="any"
            value={divisor}
            className="cnn-divisor"
            aria-label="Divide the sum by"
            onChange={(e) => setDivisor(e.target.value)}
          />
        </label>
        <label className="cnn-check">
          <input type="checkbox" checked={flipped} onChange={(e) => setFlipped(e.target.checked)} /> Flip kernel 180°
          (true convolution)
        </label>
      </div>

      <div className="cnn-buttons">
        <button type="button" className="small-button" onClick={() => go(0)} disabled={step === 0}>
          Reset
        </button>
        <button type="button" className="small-button" onClick={() => go(step - 1)} disabled={step === 0}>
          Back
        </button>
        <button type="button" className="small-button" onClick={() => go(step + 1)} disabled={step === last}>
          Next step
        </button>
        {!reducedMotion && (
          <button type="button" className="small-button" onClick={() => setPlaying((p) => !p)} disabled={step === last}>
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <button type="button" className="small-button" onClick={() => go(last)} disabled={step === last}>
          Fill all
        </button>
      </div>

      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>
            Output row {row + 1}, column {col + 1}: <strong>{fmt(Math.round(current.value * 100) / 100)}</strong>
          </span>
        </div>
        <p className="cnn-math">
          {current.products.map((p, k) => (
            <span key={k}>
              {k > 0 && " + "}
              {fmt(p.w)}×{p.x}
            </span>
          ))}{" "}
          = <strong>{fmt(current.sum)}</strong>
          {div !== 1 && (
            <>
              {" "}
              ÷ {fmt(div)} = <strong>{fmt(Math.round(current.value * 100) / 100)}</strong>
            </>
          )}
        </p>
        <p className="muted small">
          Step the window with the buttons (or focus the input grid and use the arrow keys); click an output cell to jump
          there. Each output is the dot product of the kernel and the patch under it. This computes cross-correlation, with
          no kernel flip, as CNN libraries and OpenCV's filter2D do. Try Vertical edge, then tick "Flip": the outputs
          change sign but keep their shape.
        </p>
      </figcaption>
    </figure>
  );
}
