/**
 * Anchor boxes at one grid position: three shapes (tall, square, wide) at two
 * sizes, over a person standing in front of a car. The tall anchor matches the
 * person and the wide anchor matches the car; the IoUs are computed, not typed.
 * Uses the course example: anchors 64x128 and 192x96, person 60x140, car 200x100,
 * all centred on the same point.
 */
import "./det.css";
import { centred, iou } from "./detBoxes.ts";

const CX = 200;
const CY = 260;
const CELL = 40;

const ANCHORS = [
  { name: "tall", w: 32, h: 64 },
  { name: "square", w: 64, h: 64 },
  { name: "wide", w: 96, h: 48 },
  { name: "tall", w: 64, h: 128 },
  { name: "square", w: 128, h: 128 },
  { name: "wide", w: 192, h: 96 },
].map((a) => ({ ...a, box: centred(CX, CY, a.w, a.h) }));

const TALL = ANCHORS[3]!;
const WIDE = ANCHORS[5]!;
const PERSON = { w: 60, h: 140, box: centred(CX, CY, 60, 140) };
const CAR = { w: 200, h: 100, box: centred(CX, CY, 200, 100) };

const f2 = (n: number) => n.toFixed(2);
const f3 = (n: number) => (n >= 0 ? "" : "−") + Math.abs(n).toFixed(3);

export function AnchorBoxesDiagram() {
  const personTall = iou(TALL.box, PERSON.box);
  const carWide = iou(WIDE.box, CAR.box);
  const rows = [
    { label: `person ${PERSON.w}×${PERSON.h}`, obj: PERSON },
    { label: `car ${CAR.w}×${CAR.h}`, obj: CAR },
  ];

  return (
    <figure className="widget det">
      <svg
        viewBox="40 120 320 290"
        className="det-svg"
        role="img"
        aria-label={`A person in front of a car with a grid over the image. Six anchors sit at one grid position: tall, square and wide at two sizes. The tall ${TALL.w} by ${TALL.h} anchor matches the person with IoU ${f2(personTall)}; the wide ${WIDE.w} by ${WIDE.h} anchor matches the car with IoU ${f2(carWide)}.`}
      >
        <rect x={40} y={120} width={320} height={290} className="det-canvas" />
        {/* Car behind, person in front. */}
        <g className="det-car">
          <path d="M100,300 L100,262 Q106,248 128,246 L150,214 Q156,210 166,210 L234,210 Q244,210 250,216 L272,246 Q296,248 300,262 L300,300 Z" />
          <circle cx={140} cy={300} r={12} />
          <circle cx={260} cy={300} r={12} />
        </g>
        <g className="det-person">
          <circle cx={CX} cy={206} r={14} />
          <path d="M184,224 Q200,218 216,224 L222,280 L212,282 L210,330 L190,330 L188,282 L178,280 Z" />
        </g>
        {/* Grid; the highlighted cell is the position the anchors belong to. */}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`v${i}`} x1={20 + i * CELL} y1={120} x2={20 + i * CELL} y2={410} className="det-grid" />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`h${i}`} x1={40} y1={120 + i * CELL} x2={360} y2={120 + i * CELL} className="det-grid" />
        ))}
        <rect x={CX - CELL / 2} y={CY - CELL / 2} width={CELL} height={CELL} className="det-cell" />
        {ANCHORS.map((a, i) => (
          <rect key={i} x={a.box.x1} y={a.box.y1} width={a.w} height={a.h} className="det-anchor" />
        ))}
        {/* Matched anchors (dashed) and the final boxes they are stretched into (solid). */}
        <rect x={TALL.box.x1} y={TALL.box.y1} width={TALL.w} height={TALL.h} className="det-anchor-match det-match-person" />
        <rect x={PERSON.box.x1} y={PERSON.box.y1} width={PERSON.w} height={PERSON.h} className="det-final det-match-person" />
        <rect x={WIDE.box.x1} y={WIDE.box.y1} width={WIDE.w} height={WIDE.h} className="det-anchor-match det-match-car" />
        <rect x={CAR.box.x1} y={CAR.box.y1} width={CAR.w} height={CAR.h} className="det-final det-match-car" />
        <circle cx={CX} cy={CY} r={3} className="det-centre" />
        <text x={46} y={142} className="det-label">
          tall anchor → person, IoU {f2(personTall)}
        </text>
        <line x1={110} y1={147} x2={TALL.box.x1} y2={TALL.box.y1} className="det-leader" />
        <text x={CAR.box.x1} y={CAR.box.y2 + 28} className="det-label">
          wide anchor → car, IoU {f2(carWide)}
        </text>
      </svg>
      <figcaption>
        <table className="det-table">
          <caption className="sr-only">IoU of each object with the two large anchors</caption>
          <thead>
            <tr>
              <th scope="col">Object</th>
              <th scope="col">
                IoU with tall {TALL.w}×{TALL.h}
              </th>
              <th scope="col">
                IoU with wide {WIDE.w}×{WIDE.h}
              </th>
              <th scope="col">Learned by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, obj }) => {
              const t = iou(TALL.box, obj.box);
              const w = iou(WIDE.box, obj.box);
              return (
                <tr key={label}>
                  <td>{label}</td>
                  <td className={t >= 0.5 ? "det-strong" : undefined}>{f2(t)}</td>
                  <td className={w >= 0.5 ? "det-strong" : undefined}>{f2(w)}</td>
                  <td>{t >= 0.5 ? "tall anchor" : w >= 0.5 ? "wide anchor" : "none"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted small">
          Thin grey outlines: the six anchors at the marked grid cell (tall, square and wide, at two sizes). Dashed: the
          matched anchor. Solid: the object's box. Both share the centre here, so the network only predicts a stretch:
          person t<sub>w</sub> = ln({PERSON.w}/{TALL.w}) = {f3(Math.log(PERSON.w / TALL.w))}, t<sub>h</sub> = ln(
          {PERSON.h}/{TALL.h}) = {f3(Math.log(PERSON.h / TALL.h))}; car t<sub>w</sub> = ln({CAR.w}/{WIDE.w}) ={" "}
          {f3(Math.log(CAR.w / WIDE.w))}, t<sub>h</sub> = ln({CAR.h}/{WIDE.h}) = {f3(Math.log(CAR.h / WIDE.h))}.
        </p>
      </figcaption>
    </figure>
  );
}
