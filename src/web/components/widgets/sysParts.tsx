/** Small SVG helpers shared by the "sys" group of widgets. */
import "./sys.css";

/** Arrowhead markers in four styles. Reference them as url(#<prefix>-<style>). */
export function Arrowheads({ prefix }: { prefix: string }) {
  return (
    <defs>
      {(["", "-blue", "-orange", "-bad"] as const).map((s) => (
        <marker
          key={s}
          id={`${prefix}${s || "-plain"}`}
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="4"
          orient="auto-start-reverse"
          markerUnits="userSpaceOnUse"
        >
          <path d="M0,0 L8,4 L0,8 z" className={`sys-arrowhead${s}`} />
        </marker>
      ))}
    </defs>
  );
}

/** A labelled box: a rect with one to three centred lines of text. */
export function Box({
  x,
  y,
  w,
  h,
  lines,
  tone = "",
  sub = [],
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  tone?: "" | "accent" | "good" | "warn" | "bad";
  sub?: string[];
}) {
  const all = [...lines.map((t) => ({ t, s: false })), ...sub.map((t) => ({ t, s: true }))];
  const lineH = 15;
  const top = y + h / 2 - ((all.length - 1) * lineH) / 2 + 4.5;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={6} className={tone ? `sys-box-${tone}` : "sys-box"} />
      {all.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * lineH} textAnchor="middle" className={l.s ? "sys-sub" : "sys-label"}>
          {l.t}
        </text>
      ))}
    </g>
  );
}
