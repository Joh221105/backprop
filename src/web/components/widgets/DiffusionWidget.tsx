/**
 * Interactive visual for a diffusion model. A slider steps through the
 * timesteps. Forward (q): a clean 20x20 pattern is mixed with seeded Gaussian
 * noise, x_t = sqrt(abar_t) x_0 + sqrt(1 - abar_t) eps, with the linear beta
 * schedule (1e-4 to 0.02 over 1000 steps). Reverse (learned): starting from the
 * same static, frames get cleaner until a new pattern appears. The reverse
 * frames are an idealised picture of what a trained denoiser achieves.
 */
import { useMemo, useState } from "react";
import "./sys.css";

const N = 20;
const T = 1000;
const COLUMNS = [0, 250, 500, 750, 1000];

/** sqrt(alpha-bar_t) for t = 0..T under the linear beta schedule. */
function signalSchedule(): number[] {
  const out = [1];
  let abar = 1;
  for (let t = 1; t <= T; t++) {
    const beta = 1e-4 + ((0.02 - 1e-4) * (t - 1)) / (T - 1);
    abar *= 1 - beta;
    out.push(Math.sqrt(abar));
  }
  return out;
}

/** Seeded standard-normal noise (mulberry32 + Box-Muller), so every visit looks the same. */
function seededNoise(count: number, seed: number): number[] {
  let a = seed;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()));
}

/** Pixel patterns with values in [-1, 1]: a ring (the training photo) and a house (the new sample). */
const pattern = (inside: (x: number, y: number) => boolean) =>
  Array.from({ length: N * N }, (_, i) => (inside(i % N, Math.floor(i / N)) ? 1 : -1));
const RING = pattern((x, y) => {
  const r = Math.hypot(x - 9.5, y - 9.5);
  return r > 4.5 && r < 7.5;
});
const HOUSE = pattern((x, y) => (y >= 10 && y <= 16 && x >= 5 && x <= 14 && !(x >= 9 && x <= 10 && y >= 13)) || (y >= 3 && y < 10 && Math.abs(x - 9.5) <= y - 3));

const SIGNAL = signalSchedule();
const NOISE = seededNoise(N * N, 7);
const mix = (x0: number[], t: number) => x0.map((v, i) => SIGNAL[t]! * v + Math.sqrt(1 - SIGNAL[t]! ** 2) * NOISE[i]!);

function Image({ values, className, label }: { values: number[]; className?: string; label?: string }) {
  return (
    <svg viewBox={`0 0 ${N} ${N}`} className={className} shapeRendering="crispEdges" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {values.map((v, i) => {
        const ink = Math.round(Math.max(0, Math.min(1, (v + 1) / 2)) * 100);
        return <rect key={i} x={i % N} y={Math.floor(i / N)} width={1} height={1} style={{ fill: `color-mix(in oklab, var(--text) ${ink}%, var(--surface))` }} />;
      })}
    </svg>
  );
}

export function DiffusionWidget() {
  const [mode, setMode] = useState<"forward" | "reverse">("forward");
  const [step, setStep] = useState(0); // 0..20, each step is 50 timesteps
  const t = mode === "forward" ? step * 50 : T - step * 50;
  const source = mode === "forward" ? RING : HOUSE;
  const current = useMemo(() => mix(source, t), [source, t]);
  const strips = useMemo(() => ({ forward: COLUMNS.map((c) => mix(RING, c)), reverse: COLUMNS.map((c) => mix(HOUSE, c)) }), []);

  const strip = (which: "forward" | "reverse") => (
    <div className="sys-diff-strip">
      {COLUMNS.map((c, i) => (
        <div key={c} className={mode === which && t === c ? "sys-diff-current" : undefined}>
          <Image values={strips[which][i]!} />
          x<sub>{c}</sub>
          <br />
          <span className="muted">{SIGNAL[c]!.toFixed(c === T ? 3 : 2)}</span>
        </div>
      ))}
    </div>
  );

  return (
    <figure className="widget">
      <div className="sys-controls" role="group" aria-label="Direction">
        <button type="button" className="button" aria-pressed={mode === "forward"} onClick={() => { setMode("forward"); setStep(0); }}>
          Forward q (add noise)
        </button>
        <button type="button" className="button" aria-pressed={mode === "reverse"} onClick={() => { setMode("reverse"); setStep(0); }}>
          Reverse (learned denoiser)
        </button>
      </div>
      <Image values={current} className="sys-diff-big" label={`Image at step ${t}, ${mode === "forward" ? "being noised" : "being denoised"}`} />
      <div className="sys-controls">
        <label>
          {mode === "forward" ? "Noise steps taken" : "Denoising steps taken"}
          <input type="range" min={0} max={20} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-valuetext={`t = ${t}`} />
        </label>
      </div>
      <div className="widget-readout" aria-live="polite">
        <span>
          t = <strong>{t}</strong>
        </span>
        <span>
          signal multiplier √ᾱ<sub>t</sub> = <strong>{SIGNAL[t]!.toFixed(3)}</strong>
        </span>
        <span className="muted">noise multiplier √(1 − ᾱ<sub>t</sub>) = {Math.sqrt(1 - SIGNAL[t]! ** 2).toFixed(3)}</span>
      </div>
      <p className="sys-diff-rowlabel">
        <strong>Forward →</strong> add Gaussian noise (fixed, no learning). Numbers: signal multiplier (linear schedule).
      </p>
      {strip("forward")}
      <p className="sys-diff-rowlabel">
        <strong>← Reverse</strong> (read right to left): the denoiser predicts and removes noise (learned), ending at a new image.
      </p>
      {strip("reverse")}
      <p className="sys-note">
        Denoiser (U-Net or transformer). Inputs: noisy image x<sub>t</sub>, step t, optional prompt. Output: predicted noise.
      </p>
      <figcaption className="muted small sys-caption">
        Pick a direction and drag the slider (or use the arrow keys). The noise is pseudo-random with a fixed seed. The
        reverse frames are idealised: a real denoiser removes noise a little at a time over many steps.
      </figcaption>
    </figure>
  );
}
