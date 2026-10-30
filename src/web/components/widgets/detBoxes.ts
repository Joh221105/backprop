/**
 * Small box geometry shared by the detection widgets (IoU, NMS, anchors).
 * Boxes are in corner format (x1, y1, x2, y2), like the course text.
 */
export type Box = { x1: number; y1: number; x2: number; y2: number };

export const area = (b: Box) => Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);

/** Overlap rectangle, or null when the boxes do not overlap. */
export function intersection(a: Box, b: Box): Box | null {
  const box = { x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2) };
  return box.x2 > box.x1 && box.y2 > box.y1 ? box : null;
}

export const intersectionArea = (a: Box, b: Box) => {
  const i = intersection(a, b);
  return i ? area(i) : 0;
};

export const unionArea = (a: Box, b: Box) => area(a) + area(b) - intersectionArea(a, b);

export const iou = (a: Box, b: Box) => {
  const u = unionArea(a, b);
  return u > 0 ? intersectionArea(a, b) / u : 0;
};

/** A box of the given size centred on (cx, cy). */
export const centred = (cx: number, cy: number, w: number, h: number): Box => ({
  x1: cx - w / 2,
  y1: cy - h / 2,
  x2: cx + w / 2,
  y2: cy + h / 2,
});
