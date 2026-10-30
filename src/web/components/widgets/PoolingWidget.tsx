/**
 * Max vs average pooling, 2 x 2 window with stride 2, on the 4 x 4 example
 * feature map from the course. Pick a block (click or Tab to it) to see its
 * max and its mean; a toggle moves every value one pixel within its block to
 * show that the pooled output does not change.
 */
import { useState } from "react";
import "./cnn.css";

const MAP: number[][] = [
  [1, 3, 2, 0],
  [4, 6, 1, 1],
  [0, 2, 5, 7],
  [1, 1, 3, 2],
];
const CELL = 40;
const OUT_X = 4 * CELL + 64;
const BLOCK_HUES = ["--accent", "--status-learning", "--good", "--bad"];
const BLOCK_NAMES = ["A", "B", "C", "D"];

/** Swap the left and right column inside every 2 x 2 block: each value moves one pixel. */
const shiftWithinBlocks = (m: number[][]) => m.map((row) => row.map((_, j) => row[j % 2 === 0 ? j + 1 : j - 1]!));

/** Values of block b (0..3, row-major), with their map coordinates. */
function blockCells(m: number[][], b: number) {
  const bi = Math.floor(b / 2) * 2;
  const bj = (b % 2) * 2;
  return [0, 1, 2, 3].map((k) => {
    const i = bi + Math.floor(k / 2);
    const j = bj + (k % 2);
    return { i, j, v: m[i]![j]! };
  });
}

const pool = (m: number[][], b: number) => {
  const vals = blockCells(m, b).map((c) => c.v);
  return { vals, max: Math.max(...vals), avg: vals.reduce((s, v) => s + v, 0) / vals.length };
};

export function PoolingWidget() {
  const [shifted, setShifted] = useState(false);
  const [active, setActive] = useState(0);
  const map = shifted ? shiftWithinBlocks(MAP) : MAP;
  const results = [0, 1, 2, 3].map((b) => pool(map, b));
  const cur = results[active]!;
  const maxCell = blockCells(map, active).find((c) => c.v === cur.max)!;

  const outCell = (b: number, y0: number, value: number, label: string) => {
    const x = OUT_X + (b % 2) * CELL;
    const y = y0 + Math.floor(b / 2) * CELL;
    return (
      <g key={`${label}-${b}`}>
        <rect
          x={x}
          y={y}
          width={CELL}
          height={CELL}
          className={`cnn-cell${b === active ? " cnn-cell-current" : ""}`}
          style={{ fill: `color-mix(in oklab, var(${BLOCK_HUES[b]}) 18%, var(--surface))` }}
        />
        <text x={x + CELL / 2} y={y + CELL / 2 + 5} className="cnn-num cnn-num-small">
          {Math.round(value * 100) / 100}
        </text>
      </g>
    );
  };

  return (
    <figure className="widget cnn-pool">
      <svg
        viewBox={`-2 -2 ${OUT_X + 2 * CELL + 8} ${6 * CELL - 22}`}
        className="cnn-svg cnn-svg-pool"
        role="img"
        aria-label={`A 4 by 4 feature map split into four 2 by 2 blocks, pooled to a 2 by 2 max-pooling output (${results.map((r) => r.max).join(", ")}) and a 2 by 2 average-pooling output (${results.map((r) => Math.round(r.avg * 100) / 100).join(", ")}).`}
      >
        <defs>
          <marker id="cnn-pool-head" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" className="cnn-arrow-head" />
          </marker>
        </defs>
        <text x={2 * CELL} y={14} className="cnn-label">
          Feature map 4 × 4
        </text>
        <g transform="translate(0 22)">
          {[0, 1, 2, 3].map((b) => (
            <g
              key={b}
              tabIndex={0}
              role="button"
              aria-pressed={b === active}
              aria-label={`Block ${BLOCK_NAMES[b]}: ${results[b]!.vals.join(", ")}`}
              className="cnn-clickable cnn-block"
              onClick={() => setActive(b)}
              onFocus={() => setActive(b)}
            >
              {blockCells(map, b).map((c) => (
                <g key={`${c.i}-${c.j}`}>
                  <rect
                    x={c.j * CELL}
                    y={c.i * CELL}
                    width={CELL}
                    height={CELL}
                    className="cnn-cell"
                    style={{ fill: `color-mix(in oklab, var(${BLOCK_HUES[b]}) 18%, var(--surface))` }}
                  />
                  <text x={c.j * CELL + CELL / 2} y={c.i * CELL + CELL / 2 + 5} className="cnn-num">
                    {c.v}
                  </text>
                </g>
              ))}
              <rect x={(b % 2) * 2 * CELL} y={Math.floor(b / 2) * 2 * CELL} width={2 * CELL} height={2 * CELL} className={`cnn-block-outline${b === active ? " is-active" : ""}`} />
              <text x={(b % 2) * 2 * CELL + 2 * CELL - 5} y={Math.floor(b / 2) * 2 * CELL + 2 * CELL - 5} className="cnn-block-name">
                {BLOCK_NAMES[b]}
              </text>
            </g>
          ))}
          {/* ring on the active block's maximum */}
          <circle cx={maxCell.j * CELL + CELL / 2} cy={maxCell.i * CELL + CELL / 2} r={14} className="cnn-max-ring" />
          <line
            x1={maxCell.j * CELL + CELL / 2 + 14}
            y1={maxCell.i * CELL + CELL / 2}
            x2={OUT_X + (active % 2) * CELL - 4}
            y2={Math.floor(active / 2) * CELL + CELL / 2}
            className="cnn-arrow"
            markerEnd="url(#cnn-pool-head)"
          />
        </g>
        <text x={OUT_X + CELL} y={14} className="cnn-label">
          Max
        </text>
        {results.map((r, b) => outCell(b, 22, r.max, "max"))}
        <text x={OUT_X + CELL} y={2 * CELL + 44} className="cnn-label">
          Average
        </text>
        {results.map((r, b) => outCell(b, 2 * CELL + 52, r.avg, "avg"))}
      </svg>
      <div className="cnn-buttons">
        <button type="button" className="small-button" aria-pressed={shifted} onClick={() => setShifted((s) => !s)}>
          {shifted ? "Undo shift" : "Shift values 1 pixel within blocks"}
        </button>
      </div>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span className="cnn-math">
            Block {BLOCK_NAMES[active]}: max{"{"}
            {cur.vals.join(", ")}
            {"}"} = <strong>{cur.max}</strong>
          </span>
          <span className="cnn-math">
            average = ({cur.vals.join(" + ")}) / 4 = <strong>{Math.round(cur.avg * 100) / 100}</strong>
          </span>
        </div>
        <p className="muted small">
          Click or Tab to a block to see how its max and its average are computed. Max pooling keeps only the ringed
          value; average pooling uses all four. Press Shift: every value moves one pixel inside its block, yet both pooled
          outputs stay exactly the same.
        </p>
      </figcaption>
    </figure>
  );
}
