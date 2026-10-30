/**
 * Static SVM margin diagram, using the course example w = (1, 1), b = -4:
 * boundary x1 + x2 = 4, margin edges x1 + x2 = 3 and 5 (f = -1 and f = +1),
 * support vectors (1.5, 1.5) and (2.5, 2.5) circled, margin 2/||w|| = sqrt 2.
 * A faint second line also separates the classes but with a narrow margin.
 */
import "./ml.css";

type Pt = [number, number];
const POS: Pt[] = [[2.5, 2.5], [4, 3], [3.5, 4.5], [5, 2.5], [4.5, 4], [2.5, 4], [4, 2.2]];
const NEG: Pt[] = [[1.5, 1.5], [0.5, 1], [0.5, 2], [2, 0.5], [1, 0.5], [0.5, 0.5], [0.8, 1.8]];
const W_VEC: Pt = [1, 1];
const B = -4;
const f = (p: Pt) => W_VEC[0] * p[0] + W_VEC[1] * p[1] + B;
const isSupport = (p: Pt) => Math.abs(Math.abs(f(p)) - 1) < 1e-9; // sits exactly on a margin edge
const MARGIN = 2 / Math.hypot(...W_VEC);
// Contrast line: x2 = 2.8 - 0.24 x1 (separates the data, but passes close to points)
const faint = (x: number) => 2.8 - 0.24 * x;

const S = 320, PAD = 30, MAXV = 5.5;
const sx = (v: number) => PAD + (v / MAXV) * (S - 2 * PAD);
const sy = (v: number) => S - PAD - (v / MAXV) * (S - 2 * PAD);
const line = (c: number) => ({ x1: sx(0), y1: sy(c), x2: sx(c), y2: sy(0) }); // x1 + x2 = c

export function SvmMarginDiagram() {
  const band = [[0, 3], [0, 5], [5, 0], [3, 0]].map(([a, b]) => `${sx(a!)},${sy(b!)}`).join(" ");
  return (
    <figure className="widget">
      <svg viewBox={`0 0 ${S} ${S + 50}`} className="ml-svg" style={{ maxWidth: 420 }} role="img"
        aria-label={`Two classes of points separated by the line x1 + x2 = 4. Dashed margin edges at x1 + x2 = 3 and 5 enclose an empty shaded gap of width ${MARGIN.toFixed(2)}. The support vectors (1.5, 1.5) and (2.5, 2.5) are circled. A faint second line also separates the classes but passes close to the points.`}>
        <rect x={PAD} y={PAD} width={S - 2 * PAD} height={S - 2 * PAD} className="ml-plot-bg" />
        <polygon points={band} className="ml-margin-band" />
        <line {...line(4)} className="ml-boundary" />
        <line {...line(3)} className="ml-margin-edge" />
        <line {...line(5)} className="ml-margin-edge" />
        <line x1={sx(0)} y1={sy(faint(0))} x2={sx(MAXV)} y2={sy(faint(MAXV))} className="ml-faint-line" />
        <text x={sx(5.45)} y={sy(1.15)} textAnchor="end" className="ml-muted-text ml-halo">separates, but narrow margin</text>

        {/* margin measurement between the two support vectors */}
        <line x1={sx(1.5)} y1={sy(1.5)} x2={sx(2.5)} y2={sy(2.5)} className="ml-measure" />
        <text x={sx(2.3)} y={sy(1.55)} className="ml-title ml-halo">margin ≈ {MARGIN.toFixed(2)}</text>

        {NEG.map((p, i) => (
          <rect key={`n${i}`} x={sx(p[0]) - 5} y={sy(p[1]) - 5} width={10} height={10} className="ml-class-neg" />
        ))}
        {POS.map((p, i) => <circle key={`p${i}`} cx={sx(p[0])} cy={sy(p[1])} r={5.5} className="ml-class-pos" />)}
        {[...POS, ...NEG].filter(isSupport).map((p, i) => (
          <circle key={`sv${i}`} cx={sx(p[0])} cy={sy(p[1])} r={11} className="ml-sv-ring" />
        ))}
        <text x={sx(2.5) + 14} y={sy(2.5) + 4} className="ml-muted-text ml-halo">support vector</text>
        <text x={sx(1.5)} y={sy(1.5) + 26} textAnchor="middle" className="ml-muted-text ml-halo">support vector</text>

        {[[3, "f = −1"], [4, "f = 0"], [5, "f = +1"]].map(([c, t]) => (
          <text key={c} x={sx(Number(c)) + 3} y={sy(0) - 4} className="ml-tick">{t}</text>
        ))}
        <text x={S - PAD} y={S - PAD + 16} textAnchor="end" className="ml-muted-text">x₁ →</text>
        <text x={PAD - 6} y={PAD + 4} textAnchor="end" className="ml-muted-text">x₂</text>
        <text x={PAD} y={S + 8} className="ml-muted-text">● class +1   ■ class −1   solid: boundary x₁ + x₂ = 4</text>
        <text x={PAD} y={S + 24} className="ml-muted-text">dashed: margin edges x₁ + x₂ = 3 and 5</text>
        <text x={PAD} y={S + 40} className="ml-muted-text">margin width = 2/‖w‖ = 2/√2 ≈ {MARGIN.toFixed(2)}</text>
      </svg>
      <figcaption className="muted small">
        Only the two circled points touch the margin edges; moving any other point (without crossing into the gap) leaves
        the boundary where it is.
      </figcaption>
    </figure>
  );
}
