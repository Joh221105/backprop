/**
 * Static diagram of the CNN feature hierarchy: an input photo, then four
 * stages whose blocks shrink in height and width but deepen in channels
 * (56x56x64 -> 28x28x128 -> 14x14x256 -> 7x7x512). Under each stage, sketches
 * of what its units respond to (edges -> textures -> parts -> objects) and a
 * receptive-field square that grows relative to the input.
 */
import type { ReactNode } from "react";
import "./cnn.css";

type Stage = { name: string; size: string; side: number; depth: number; rf: number; sees: string; patches: ReactNode };

/** Draw a box with a front face of side x side and an oblique depth (pixels). */
function Block({ side, depth }: { side: number; depth: number }) {
  const d = depth * 0.6; // oblique offset
  const x = (110 - side - d) / 2;
  const y = 10 + d + (80 - side) / 2;
  return (
    <g className="cnn-block3d">
      <path d={`M${x},${y} l${d},${-d} h${side} l${-d},${d} z`} className="cnn-face-top" />
      <path d={`M${x + side},${y} l${d},${-d} v${side} l${-d},${d} z`} className="cnn-face-side" />
      <rect x={x} y={y} width={side} height={side} className="cnn-face-front" />
    </g>
  );
}

// Tiny sketches of the patterns each stage responds to (30 x 30 tiles).
const tile = (x: number, children: ReactNode) => (
  <g transform={`translate(${x} 0)`}>
    <rect width={30} height={30} className="cnn-tile" />
    {children}
  </g>
);
const EDGES = (
  <>
    {tile(0, <line x1={15} y1={3} x2={15} y2={27} className="cnn-sketch" />)}
    {tile(35, <line x1={4} y1={26} x2={26} y2={4} className="cnn-sketch" />)}
    {tile(70, <circle cx={15} cy={15} r={9} className="cnn-blob" />)}
  </>
);
const TEXTURES = (
  <>
    {tile(0, <path d="M8,24 V8 H24" className="cnn-sketch" />)}
    {tile(35, <path d="M5,5h10v10h-10z M15,15h10v10h-10z" className="cnn-fill-sketch" />)}
    {tile(70, <path d="M4,9 H26 M4,15 H26 M4,21 H26" className="cnn-sketch" />)}
  </>
);
const PARTS = (
  <>
    {tile(0, <><ellipse cx={15} cy={15} rx={11} ry={6} className="cnn-sketch" /><circle cx={15} cy={15} r={3} className="cnn-fill-sketch" /></>)}
    {tile(35, <><circle cx={15} cy={15} r={10} className="cnn-sketch" /><path d="M15,5 V25 M5,15 H25 M8,8 L22,22 M22,8 L8,22" className="cnn-thin-sketch" /></>)}
  </>
);
const OBJECTS = (
  <>
    {tile(0, <><circle cx={15} cy={15} r={11} className="cnn-sketch" /><circle cx={11} cy={12} r={1.6} className="cnn-fill-sketch" /><circle cx={19} cy={12} r={1.6} className="cnn-fill-sketch" /><path d="M10,19 Q15,23 20,19" className="cnn-thin-sketch" /></>)}
    {tile(35, <><path d="M3,20 V15 L9,9 H20 L26,15 V20 Z" className="cnn-sketch" /><circle cx={9} cy={21} r={3} className="cnn-fill-sketch" /><circle cx={21} cy={21} r={3} className="cnn-fill-sketch" /></>)}
  </>
);
const PHOTO = (
  <>
    {tile(35, <><circle cx={22} cy={9} r={3.5} className="cnn-fill-sketch" /><path d="M2,27 L11,13 L18,22 L22,17 L28,27" className="cnn-sketch" /></>)}
  </>
);

const STAGES: Stage[] = [
  { name: "Input", size: "224 × 224 × 3", side: 80, depth: 4, rf: 0, sees: "raw pixels", patches: PHOTO },
  { name: "Stage 1", size: "56 × 56 × 64", side: 60, depth: 10, rf: 4, sees: "edges, colour blobs", patches: EDGES },
  { name: "Stage 2", size: "28 × 28 × 128", side: 44, depth: 18, rf: 9, sees: "corners, textures", patches: TEXTURES },
  { name: "Stage 3", size: "14 × 14 × 256", side: 30, depth: 28, rf: 18, sees: "object parts (eyes, wheels)", patches: PARTS },
  { name: "Stage 4", size: "7 × 7 × 512", side: 18, depth: 40, rf: 34, sees: "whole objects (faces, cars)", patches: OBJECTS },
];

export function CnnHierarchyDiagram() {
  return (
    <figure className="widget cnn-hier">
      <ol className="cnn-hier-list">
        {STAGES.map((s) => (
          <li key={s.name} className="cnn-hier-stage">
            <div className="cnn-hier-name">{s.name}</div>
            <svg
              viewBox="0 0 110 190"
              className="cnn-hier-svg"
              role="img"
              aria-label={`${s.name}: ${s.size} (height × width × channels). Responds to ${s.sees}.${s.rf ? " Receptive field shown as a share of the input." : ""}`}
            >
              <Block side={s.side} depth={s.depth} />
              <g transform="translate(2.5 104)">{s.patches}</g>
              {/* receptive field: the share of the input image one unit here can see */}
              <g transform="translate(35 146)">
                <rect width={40} height={40} className="cnn-tile" />
                {s.rf > 0 && <rect x={20 - s.rf / 2} y={20 - s.rf / 2} width={s.rf} height={s.rf} className="cnn-rf" />}
              </g>
            </svg>
            <div className="cnn-hier-size">{s.size}</div>
            <div className="cnn-hier-sees">{s.sees}</div>
          </li>
        ))}
      </ol>
      <figcaption>
        <p className="muted small">
          Left to right, each block gets smaller in height and width but deeper in channels. Sketches: the kind of patch
          that excites units at that depth. Bottom square: the input image, with the shaded part one unit can see (its
          receptive field), which grows with depth. Sizes follow a ResNet-style network on a 224 × 224 image; the
          receptive-field squares are illustrative, not to scale.
        </p>
      </figcaption>
    </figure>
  );
}
