/**
 * The U-Net shape: encoder down the left, decoder up the right, and skip
 * connections that copy each encoder FEATURE MAP across and concatenate it
 * onto the up-sampled decoder map. Hover or focus a level to highlight its
 * encoder map, skip arrow and concatenated decoder map. Sizes assume padded
 * 3x3 convolutions and a 256x256 input (the original paper used unpadded ones).
 */
import { useState } from "react";
import "./det.css";

const LEVELS = [0, 1, 2, 3, 4].map((i) => ({
  i,
  res: 256 >> i,
  ch: 64 << i,
  w: 8 + 6 * i, // wider = more channels
  h: 64 - 9 * i, // shorter = lower resolution
  yc: 90 + 72 * i,
}));

const ENC_X = (i: number) => 60 + 44 * i;
const DEC_RIGHT = (i: number) => 570 - 44 * i;
const MID = 315;
const size = (l: { res: number; ch: number }) => `${l.res}×${l.res}×${l.ch}`;

function describe(i: number | null): string {
  if (i === null) return "Hover over or focus a level to see what its skip connection carries.";
  const l = LEVELS[i]!;
  if (i === 4) return `Bottleneck: ${size(l)}, the coarsest and most abstract features. No skip connection at this level.`;
  return `Level ${i + 1}: the encoder's ${size(l)} feature map (not the raw image) is copied across and concatenated with the ${size(l)} map from the 2×2 up-conv, giving ${l.res}×${l.res}×${2 * l.ch}. Two 3×3 convolutions bring it back to ${l.ch} channels.`;
}

export function UNetDiagram() {
  const [active, setActive] = useState<number | null>(null);

  return (
    <figure className={`widget det det-unet${active !== null ? " has-active" : ""}`}>
      <div className="det-scroll">
        <svg viewBox="0 0 650 410" className="det-svg det-svg-wide" role="group" aria-label="U-Net architecture">
          <defs>
            <marker id="det-unet-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="det-arrowhead" />
            </marker>
            <pattern id="det-unet-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="5" className="det-hatch-line" />
            </pattern>
          </defs>

          {/* Input image and output mask. */}
          <rect x={10} y={75} width={30} height={30} className="det-unet-io" />
          <text x={25} y={68} className="det-label" textAnchor="middle">image</text>
          <line x1={42} y1={90} x2={58} y2={90} className="det-arrow" markerEnd="url(#det-unet-head)" />
          <rect x={606} y={75} width={30} height={30} className="det-unet-io det-unet-mask" />
          <text x={621} y={68} className="det-label" textAnchor="middle">mask</text>
          <line x1={572} y1={90} x2={604} y2={90} className="det-arrow" markerEnd="url(#det-unet-head)" />
          <text x={621} y={120} className="det-label" textAnchor="middle">1×1 conv</text>

          {/* Down (max pool) and up (up-conv) arrows between levels. */}
          {LEVELS.slice(0, 4).map((l) => {
            const n = LEVELS[l.i + 1]!;
            const downTo = n.i === 4 ? MID : ENC_X(n.i) + n.w / 2;
            const upFrom = n.i === 4 ? MID : DEC_RIGHT(n.i) - n.w;
            return (
              <g key={l.i}>
                <line x1={ENC_X(l.i) + l.w / 2} y1={l.yc + l.h / 2 + 2} x2={downTo} y2={n.yc - n.h / 2 - 3} className="det-arrow" markerEnd="url(#det-unet-head)" />
                <line x1={upFrom} y1={n.yc - n.h / 2 - 2} x2={DEC_RIGHT(l.i) - l.w} y2={l.yc + l.h / 2 + 3} className="det-arrow" markerEnd="url(#det-unet-head)" />
              </g>
            );
          })}
          <text x={8} y={205} className="det-label">2×2 max pool ↘</text>
          <text x={642} y={205} className="det-label" textAnchor="end">↗ 2×2 up-conv</text>

          {LEVELS.map((l) => {
            const isBottom = l.i === 4;
            const top = l.yc - l.h / 2;
            const encX = isBottom ? MID - l.w / 2 : ENC_X(l.i);
            const decX = DEC_RIGHT(l.i) - 2 * l.w;
            return (
              <g
                key={l.i}
                className={`det-unet-level${active === l.i ? " is-active" : ""}`}
                tabIndex={0}
                role="group"
                aria-label={describe(l.i)}
                onMouseEnter={() => setActive(l.i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(l.i)}
                onBlur={() => setActive(null)}
              >
                <rect x={encX} y={top} width={l.w} height={l.h} className="det-unet-enc" />
                <text {...(l.i === 0 ? { x: encX + l.w / 2, y: top - 6, textAnchor: "middle" } : isBottom ? { x: encX + l.w / 2, y: top + l.h + 13, textAnchor: "middle" } : { x: encX - 6, y: l.yc + 4, textAnchor: "end" })} className="det-label">
                  {size(l)}
                </text>
                {!isBottom && (
                  <>
                    <line x1={encX + l.w + 3} y1={l.yc} x2={decX - 3} y2={l.yc} className="det-skip" markerEnd="url(#det-unet-head)" />
                    <text x={(encX + l.w + decX) / 2} y={l.yc - 6} className="det-label det-skip-label" textAnchor="middle">
                      {l.i === 0 ? "copy feature map + concatenate" : "copy + concatenate"}
                    </text>
                    {/* Decoder map = copied encoder features (hatched) stacked with up-sampled features. */}
                    <rect x={decX} y={top} width={l.w} height={l.h} className="det-unet-copy" />
                    <rect x={decX} y={top} width={l.w} height={l.h} fill="url(#det-unet-hatch)" />
                    <rect x={decX + l.w} y={top} width={l.w} height={l.h} className="det-unet-dec" />
                    <text {...(l.i === 0 ? { x: decX + l.w, y: top - 6, textAnchor: "middle" } : { x: decX + 2 * l.w + 6, y: l.yc + 4, textAnchor: "start" })} className="det-label">
                      {size(l)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
          <text x={ENC_X(0)} y={24} className="det-label det-strong">encoder (downsampling)</text>
          <text x={DEC_RIGHT(0)} y={24} className="det-label det-strong" textAnchor="end">decoder (upsampling)</text>
        </svg>
      </div>
      <figcaption>
        <p className="det-message" aria-live="polite">
          {describe(active)}
        </p>
        <p className="muted small">
          Block height shows resolution, width shows channels. On the right, the hatched half of each block is the copied
          encoder feature map and the plain half is the up-sampled decoder map; they are concatenated (stacked as
          channels), not added. Hover over or tab to a level.
        </p>
      </figcaption>
    </figure>
  );
}
