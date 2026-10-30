/**
 * Feature Pyramid Network: the backbone's maps C2-C5 (bottom-up), a top-down
 * pathway that upsamples 2x, lateral 1x1 convs, merging by ADDITION, and a
 * prediction head on every pyramid level P2-P5. An inset contrasts U-Net,
 * which merges by concatenation and predicts only at the top level.
 * Sizes assume a 512x512 input and a ResNet backbone.
 */
import "./det.css";

const INPUT = 512;
const LEVELS = [
  { k: 2, ch: 256, side: 80, yc: 335 },
  { k: 3, ch: 512, side: 60, yc: 245 },
  { k: 4, ch: 1024, side: 44, yc: 160 },
  { k: 5, ch: 2048, side: 32, yc: 85 },
].map((l) => ({ ...l, stride: 2 ** l.k, res: INPUT / 2 ** l.k }));

const CX = 130; // C column centre
const PLUS = 320; // merge circles
const PX = 420; // P column centre
const HEAD = 520; // head boxes (left edge)

export function FpnDiagram() {
  return (
    <figure className="widget det">
      <div className="det-scroll" tabIndex={0} role="region" aria-label="FPN diagram (scrolls sideways on small screens)">
        <svg
          viewBox="0 0 640 475"
          className="det-svg det-svg-wide"
          role="img"
          aria-label="Feature Pyramid Network. Left: backbone maps C2 to C5, shrinking upward, strides 4 to 32. Each C map goes through a 1×1 convolution to a merge point, where it is added to the 2× upsampled map from the level above, giving P5 down to P2, all 256 channels. Every P level has its own prediction head: small objects on P2, large on P5. Inset: U-Net instead concatenates and predicts once."
        >
          <defs>
            <marker id="det-fpn-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="det-arrowhead" />
            </marker>
          </defs>
          <text x={CX} y={30} className="det-label det-strong" textAnchor="middle">bottom-up (backbone)</text>
          <text x={PX} y={30} className="det-label det-strong" textAnchor="middle">top-down</text>
          <text x={HEAD + 28} y={30} className="det-label det-strong" textAnchor="middle">heads</text>
          <text x={PLUS} y={52} className="det-label" textAnchor="middle">merge: add (+)</text>

          {/* Input image and bottom-up arrows. */}
          <rect x={CX - 20} y={398} width={40} height={40} className="det-unet-io" />
          <text x={CX} y={455} className="det-label" textAnchor="middle">image {INPUT}×{INPUT}</text>
          <line x1={CX} y1={396} x2={CX} y2={378} className="det-arrow" markerEnd="url(#det-fpn-head)" />
          {LEVELS.slice(0, 3).map((l, j) => {
            const n = LEVELS[j + 1]!;
            return <line key={l.k} x1={CX} y1={l.yc - l.side / 2 - 2} x2={CX} y2={n.yc + n.side / 2 + 3} className="det-arrow" markerEnd="url(#det-fpn-head)" />;
          })}

          {LEVELS.map((l, j) => {
            const half = l.side / 2;
            const top = LEVELS[j + 1];
            const turnY = l.yc - half - 8;
            return (
              <g key={l.k}>
                {/* Backbone map C_k with its name, stride and size. */}
                <rect x={CX - half} y={l.yc - half} width={l.side} height={l.side} className="det-unet-enc" />
                <text x={CX - half - 8} y={l.yc - 6} className="det-label det-strong" textAnchor="end">C{l.k} · stride {l.stride}</text>
                <text x={CX - half - 8} y={l.yc + 9} className="det-label" textAnchor="end">{l.res}×{l.res}×{l.ch}</text>

                {/* Lateral 1x1 conv: into the + (or straight to P5 at the top). */}
                <line x1={CX + half + 3} y1={l.yc} x2={top ? PLUS - 14 : PX - half - 3} y2={l.yc} className="det-arrow" markerEnd="url(#det-fpn-head)" />
                <text x={(CX + half + PLUS) / 2 - 4} y={l.yc - 5} className="det-label" textAnchor="middle">1×1 conv</text>
                {top && (
                  <>
                    <circle cx={PLUS} cy={l.yc} r={11} className="det-merge" />
                    <text x={PLUS} y={l.yc + 5} className="det-merge-text" textAnchor="middle">+</text>
                    <line x1={PLUS + 12} y1={l.yc} x2={PX - half - 3} y2={l.yc} className="det-arrow" markerEnd="url(#det-fpn-head)" />
                    {/* Top-down: upsample the level above 2x and bring it to the + */}
                    <path
                      d={`M${PX},${top.yc + top.side / 2 + 2} V${turnY} H${PLUS} V${l.yc - 14}`}
                      className="det-arrow det-topdown"
                      markerEnd="url(#det-fpn-head)"
                    />
                    <text x={PLUS - 6} y={(turnY + l.yc - 14) / 2 + 4} className="det-label" textAnchor="end">upsample 2×</text>
                  </>
                )}

                {/* Pyramid level P_k and its head. */}
                <rect x={PX - half} y={l.yc - half} width={l.side} height={l.side} className="det-unet-dec" />
                <text x={PX + half + 6} y={l.yc - 6} className="det-label det-strong">P{l.k}</text>
                <line x1={PX + half + 3} y1={l.yc} x2={HEAD - 3} y2={l.yc} className="det-arrow" markerEnd="url(#det-fpn-head)" />
                <rect x={HEAD} y={l.yc - 12} width={56} height={24} rx={4} className="det-head" />
                <text x={HEAD + 28} y={l.yc + 4} className="det-label" textAnchor="middle">head</text>
              </g>
            );
          })}
          {/* Object scale per level: a small object on P2, a large one on P5. */}
          <rect x={PX + 22} y={LEVELS[0]!.yc - 34} width={8} height={8} className="det-object" />
          <text x={HEAD + 28} y={LEVELS[0]!.yc + 28} className="det-label" textAnchor="middle">small objects</text>
          <rect x={PX - 12} y={LEVELS[3]!.yc - 12} width={24} height={24} className="det-object" />
          <text x={HEAD + 28} y={LEVELS[3]!.yc + 28} className="det-label" textAnchor="middle">large objects</text>

          {/* Inset: U-Net's merge for contrast. */}
          <rect x={190} y={392} width={440} height={76} rx={6} className="det-inset" />
          <text x={200} y={408} className="det-label det-strong">For contrast, U-Net merges by concatenation:</text>
          <rect x={210} y={420} width={26} height={26} className="det-unet-enc" />
          <text x={223} y={460} className="det-label" textAnchor="middle">encoder map</text>
          <line x1={238} y1={433} x2={286} y2={433} className="det-arrow" markerEnd="url(#det-fpn-head)" />
          <circle cx={300} cy={433} r={12} className="det-merge" />
          <text x={300} y={438} className="det-merge-text" textAnchor="middle">‖</text>
          <rect x={340} y={420} width={26} height={26} className="det-unet-dec" />
          <text x={353} y={460} className="det-label" textAnchor="middle">up-sampled</text>
          <line x1={338} y1={433} x2={314} y2={433} className="det-arrow" markerEnd="url(#det-fpn-head)" />
          <text x={384} y={430} className="det-label">concat: channels stack (64 + 64 = 128)</text>
          <text x={384} y={448} className="det-label">one output, at the top level only</text>
        </svg>
      </div>
      <figcaption>
        <p className="muted small">
          Square size shows resolution. Every P level has 256 channels, so the lateral 1×1 convs exist to bring each C map
          to 256 channels; the maps can then be added element by element (+). U-Net instead stacks maps side by side (‖)
          and predicts only from its final level.
        </p>
      </figcaption>
    </figure>
  );
}
