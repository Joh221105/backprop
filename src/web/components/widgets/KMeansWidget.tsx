/**
 * Interactive k-means: 24 unlabelled points in three blobs. Step alternates
 * between "assign each point to its nearest centroid" and "move each centroid
 * to the mean of its points", with a live inertia readout (sum of squared
 * distances from each point to its centroid). A preset start shows k-means
 * stuck in a poor local optimum with two centroids in one blob.
 */
import { useState } from "react";
import "./ml.css";

type Pt = { x: number; y: number };

const POINTS: Pt[] = [
  // blob A (top left)
  { x: 1.2, y: 7.6 }, { x: 2.0, y: 8.4 }, { x: 2.6, y: 7.2 }, { x: 1.6, y: 6.6 }, { x: 2.9, y: 8.1 }, { x: 1.0, y: 8.6 }, { x: 2.2, y: 6.2 }, { x: 3.1, y: 7.0 },
  // blob B (top right)
  { x: 6.8, y: 8.6 }, { x: 7.6, y: 7.9 }, { x: 6.4, y: 7.6 }, { x: 7.2, y: 9.1 }, { x: 8.1, y: 8.5 }, { x: 6.9, y: 7.0 }, { x: 7.9, y: 7.2 }, { x: 6.2, y: 8.4 },
  // blob C (bottom)
  { x: 4.6, y: 2.4 }, { x: 5.4, y: 1.6 }, { x: 5.9, y: 2.8 }, { x: 4.9, y: 3.3 }, { x: 6.3, y: 1.9 }, { x: 4.2, y: 1.5 }, { x: 5.6, y: 3.6 }, { x: 5.1, y: 2.0 },
];
// Two centroids inside blob A, one between B and C: converges to a poor split.
const STUCK_START: Pt[] = [{ x: 1.4, y: 7.4 }, { x: 2.7, y: 7.8 }, { x: 6.2, y: 5.4 }];

const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const nearest = (p: Pt, cs: Pt[]) => cs.reduce((best, c, i) => (d2(p, c) < d2(p, cs[best]!) ? i : best), 0);
const assignAll = (cs: Pt[]) => POINTS.map((p) => nearest(p, cs));
const updateCentroids = (cs: Pt[], assign: number[]) =>
  cs.map((c, k) => {
    const mine = POINTS.filter((_, i) => assign[i] === k);
    if (!mine.length) return c; // empty cluster: leave it where it is
    return { x: mine.reduce((s, p) => s + p.x, 0) / mine.length, y: mine.reduce((s, p) => s + p.y, 0) / mine.length };
  });
const inertia = (cs: Pt[], assign: number[]) => POINTS.reduce((s, p, i) => s + d2(p, cs[assign[i]!]!), 0);

// Small seeded random generator (mulberry32) so "new random start" is repeatable.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Forgy start: k distinct data points chosen at random.
function randomStart(k: number, seed: number): Pt[] {
  const r = rng(seed);
  const idx = POINTS.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j]!, idx[i]!];
  }
  return idx.slice(0, k).map((i) => ({ ...POINTS[i]! }));
}

const SIZE = 300;
const PAD = 20;
const sx = (v: number) => PAD + (v / 10) * (SIZE - 2 * PAD);
const sy = (v: number) => SIZE - PAD - (v / 10) * (SIZE - 2 * PAD);
const SERIES = ["ml-s1", "ml-s2", "ml-s3", "ml-s4", "ml-s6", "ml-s5"];

// One shape per cluster so colour is never the only cue.
function Marker({ p, k, cls }: { p: Pt; k: number; cls: string }) {
  const cx = sx(p.x), cy = sy(p.y), r = 5;
  const props = { className: cls };
  switch (k) {
    case 1: return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} {...props} />;
    case 2: return <path d={`M${cx},${cy - r - 1} L${cx + r + 1},${cy + r} L${cx - r - 1},${cy + r} z`} {...props} />;
    case 3: return <path d={`M${cx},${cy - r - 1} L${cx + r + 1},${cy} L${cx},${cy + r + 1} L${cx - r - 1},${cy} z`} {...props} />;
    case 4: return <path d={`M${cx - r - 1},${cy - r} L${cx + r + 1},${cy - r} L${cx},${cy + r + 1} z`} {...props} />;
    case 5: return <rect x={cx - r - 1} y={cy - 2.5} width={2 * r + 2} height={5} {...props} />;
    default: return <circle cx={cx} cy={cy} r={r} {...props} />;
  }
}

export function KMeansWidget() {
  const [k, setK] = useState(3);
  const [seed, setSeed] = useState(7);
  const [centroids, setCentroids] = useState<Pt[]>(() => randomStart(3, 7));
  const [assign, setAssign] = useState<number[] | null>(null);
  const [next, setNext] = useState<"assign" | "update">("assign");
  const [round, setRound] = useState(0);
  const [converged, setConverged] = useState(false);

  const restart = (cs: Pt[]) => {
    setCentroids(cs);
    setAssign(null);
    setNext("assign");
    setRound(0);
    setConverged(false);
  };

  const step = () => {
    if (next === "assign") {
      const a = assignAll(centroids);
      if (assign && a.every((v, i) => v === assign[i])) setConverged(true);
      setAssign(a);
      setRound((r) => r + 1);
      setNext("update");
    } else if (assign) {
      setCentroids(updateCentroids(centroids, assign));
      setNext("assign");
    }
  };

  const score = assign ? inertia(centroids, assign) : null;
  const sizes = centroids.map((_, c) => (assign ? assign.filter((a) => a === c).length : 0));

  return (
    <figure className="widget">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="ml-svg" style={{ maxWidth: 360 }} role="img"
        aria-label={`Scatter plot of ${POINTS.length} points with ${k} centroids, shown as numbered crosses. ${assign ? "Each point is shaped by the centroid it is assigned to." : "Points are not yet assigned."}`}>
        <rect x={PAD} y={PAD} width={SIZE - 2 * PAD} height={SIZE - 2 * PAD} className="ml-plot-bg" />
        {POINTS.map((p, i) =>
          assign ? <Marker key={i} p={p} k={assign[i]!} cls={`ml-point ${SERIES[assign[i]!]}`} /> : <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={4.5} className="ml-point-unassigned" />,
        )}
        {centroids.map((c, i) => {
          const cx = sx(c.x), cy = sy(c.y), r = 8;
          const d = `M${cx - r},${cy - r} L${cx + r},${cy + r} M${cx + r},${cy - r} L${cx - r},${cy + r}`;
          return (
            <g key={i} className={SERIES[i]}>
              <path d={d} className="ml-centroid-outline" />
              <path d={d} className="ml-centroid" />
              <text x={cx + 10} y={cy - 8} className="ml-centroid-label">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      <div className="ml-controls">
        <button type="button" className="button primary" onClick={step} disabled={converged}>
          {next === "assign" ? "Step: assign points" : "Step: move centroids"}
        </button>
        <label>
          k = <span className="ml-num">{k}</span>
          <input type="range" min={1} max={6} value={k} onChange={(e) => { const nk = Number(e.target.value); setK(nk); restart(randomStart(nk, seed)); }} />
        </label>
        <button type="button" className="button" onClick={() => { const s = seed + 1; setSeed(s); restart(randomStart(k, s)); }}>New random start</button>
        <button type="button" className="button" onClick={() => { setK(3); restart(STUCK_START.map((c) => ({ ...c }))); }}>Bad start (k = 3)</button>
      </div>
      <figcaption>
        <div className="widget-readout" aria-live="polite">
          <span>Round <strong className="ml-num">{round}</strong></span>
          <span>Inertia: <strong className="ml-num">{score === null ? "assign first" : score.toFixed(2)}</strong></span>
          {assign && <span className="muted">Cluster sizes: {sizes.join(", ")}</span>}
          {converged && <span><strong>Converged:</strong> no point changed cluster.</span>}
        </div>
        <p className="muted small">
          Press Step repeatedly: assign, then move, until nothing changes. Inertia never goes up. Try "Bad start": it
          converges with two centroids sharing one blob and a higher final inertia than a good start.
        </p>
      </figcaption>
    </figure>
  );
}
