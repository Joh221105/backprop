/**
 * Static diagram of the GAN training loop: noise -> generator -> fake image;
 * real images from the dataset; both go into the discriminator, which outputs
 * P(real). Step 1 (blue, dashed) updates D from its loss; step 2 (orange,
 * dotted) sends the gradient back through the frozen D into G.
 */
import { useId } from "react";
import { Arrowheads, Box } from "./sysParts.tsx";

// A tiny 4x4 "image" drawn as pixel squares (1 = ink).
function Pixels({ x, y, size, cells }: { x: number; y: number; size: number; cells: number[] }) {
  const c = size / 4;
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} className="sys-box" />
      {cells.map((v, i) =>
        v ? (
          <rect key={i} x={x + (i % 4) * c} y={y + Math.floor(i / 4) * c} width={c} height={c} style={{ fill: "var(--text)" }} opacity={0.75} />
        ) : null,
      )}
    </g>
  );
}

const FAKE = [0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0];
const REAL = [0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0];

function Step({ x, y, n, tone }: { x: number; y: number; n: number; tone: "blue" | "orange" }) {
  return (
    <g>
      <circle cx={x} cy={y} r={10} className="sys-box" style={{ stroke: `var(${tone === "blue" ? "--status-review" : "--status-learning"})`, strokeWidth: 2 }} />
      <text x={x} y={y + 4.5} textAnchor="middle" className="sys-label-strong">{n}</text>
    </g>
  );
}

export function GanDiagram() {
  const id = "gan" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const m = (s: string) => `url(#${id}-${s})`;
  return (
    <figure className="widget">
      <svg
        viewBox="0 0 400 300"
        className="sys-svg"
        role="img"
        aria-label="GAN loop. Random noise z goes into the generator, which makes a fake image. Real images come from the dataset. Both feed the discriminator, which outputs the probability that its input is real. Step 1 updates the discriminator from its loss; step 2 passes the gradient back through the frozen discriminator into the generator."
      >
        <Arrowheads prefix={id} />
        <Box x={6} y={24} w={72} h={44} lines={["noise z"]} sub={["random"]} />
        <line x1={78} y1={46} x2={104} y2={46} className="sys-arrow" markerEnd={m("plain")} />
        <Box x={104} y={24} w={94} h={44} lines={["Generator"]} sub={["G"]} tone="accent" />
        <line x1={198} y1={46} x2={222} y2={46} className="sys-arrow" markerEnd={m("plain")} />
        <Pixels x={222} y={24} size={44} cells={FAKE} />
        <text x={244} y={16} textAnchor="middle" className="sys-sub">fake image</text>
        <line x1={260} y1={70} x2={300} y2={126} className="sys-arrow" markerEnd={m("plain")} />

        {/* Real images: a small stack */}
        <rect x={198} y={206} width={44} height={44} className="sys-box" />
        <rect x={194} y={210} width={44} height={44} className="sys-box" />
        <Pixels x={190} y={214} size={44} cells={REAL} />
        <text x={212} y={274} textAnchor="middle" className="sys-sub">real images</text>
        <text x={212} y={288} textAnchor="middle" className="sys-sub">(dataset)</text>
        <line x1={242} y1={222} x2={284} y2={182} className="sys-arrow" markerEnd={m("plain")} />

        <Box x={262} y={128} w={110} h={52} lines={["Discriminator"]} sub={["D"]} tone="warn" />
        <line x1={330} y1={180} x2={330} y2={226} className="sys-arrow" markerEnd={m("plain")} />
        <Box x={282} y={228} w={90} h={44} lines={["P(real)"]} sub={["between 0 and 1"]} tone="good" />

        {/* Step 1: D's loss updates D only */}
        <path d="M372,250 C398,250 398,154 374,154" className="sys-arrow-blue" markerEnd={m("blue")} />
        <Step x={388} y={202} n={1} tone="blue" />

        {/* Step 2: gradient flows back through frozen D into G */}
        <path d="M290,228 L290,182" className="sys-arrow-orange" />
        <path d="M264,140 C210,128 160,110 152,72" className="sys-arrow-orange" markerEnd={m("orange")} />
        <Step x={196} y={124} n={2} tone="orange" />
      </svg>
      <figcaption className="small sys-caption">
        <ul style={{ margin: "0 0 0.4rem", paddingLeft: "1.2rem" }}>
          <li>
            <strong>Step 1</strong> (blue, dashed): the discriminator's loss compares its outputs with the true labels
            (real = 1, fake = 0). Update D only.
          </li>
          <li>
            <strong>Step 2</strong> (orange, dotted): the gradient flows back through the frozen D into G, pushing it to
            make fakes score as real. Update G only.
          </li>
        </ul>
        <span className="muted">Alternate steps 1 and 2. The ideal end point: D outputs 0.5 everywhere because it can no longer tell real from fake.</span>
      </figcaption>
    </figure>
  );
}
