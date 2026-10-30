/**
 * Interactive visual for the CAP theorem. Two replicas, East and West, each
 * hold price = 10. Cut the link (a partition), write 12 at East, then read at
 * West: in CP mode West refuses, in AP mode it answers with its possibly stale
 * copy. With the link intact, reads return the latest value in both modes.
 * Healing the link reconciles the copies.
 */
import { useId, useState } from "react";
import { Arrowheads, Box } from "./sysParts.tsx";

type Mode = "cp" | "ap";
type State = { linkUp: boolean; east: number; west: number; reply: string | null; note: string };

const START: State = { linkUp: true, east: 10, west: 10, reply: null, note: "Both copies hold price = 10 and the link is up." };

/** Pure transitions, one per button. */
function write(s: State): State {
  return s.linkUp
    ? { ...s, east: 12, west: 12, reply: null, note: "East stores 12 and copies it to West over the link." }
    : { ...s, east: 12, reply: null, note: "East stores 12, but the link is cut: West still holds 10." };
}
function read(s: State, mode: Mode): State {
  if (s.linkUp) return { ...s, reply: `${s.west}`, note: `No partition: C and A together. West answers ${s.west}, the latest value.` };
  return mode === "cp"
    ? { ...s, reply: "error: cannot confirm latest value", note: "CP: West refuses rather than risk a stale answer. Consistent, but not available." }
    : { ...s, reply: `${s.west} (may be stale)`, note: "AP: West answers from its own copy. Available, but possibly not consistent." };
}
function toggleLink(s: State): State {
  if (s.linkUp) return { ...s, linkUp: false, reply: null, note: "Link cut: the two replicas can't talk (a network partition)." };
  const differed = s.east !== s.west;
  return {
    ...s,
    linkUp: true,
    west: s.east,
    reply: null,
    note: differed ? `Link healed: the copies reconcile, and West now holds ${s.east}.` : "Link healed; the copies already agree.",
  };
}

export function CapTheoremWidget() {
  const [s, setS] = useState<State>(START);
  const [mode, setMode] = useState<Mode>("cp");
  const id = "cap" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const m = (k: string) => `url(#${id}-${k})`;
  const replyTone = s.reply === null ? undefined : s.reply.startsWith("error") ? "bad" : s.reply.includes("stale") ? "warn" : "good";

  return (
    <figure className="widget">
      <svg
        viewBox="0 0 400 196"
        className="sys-svg"
        role="img"
        aria-label={`Replica East holds price = ${s.east}; replica West holds price = ${s.west}. The link between them is ${s.linkUp ? "up" : "cut"}.${s.reply ? ` The read at West returned: ${s.reply}.` : ""}`}
      >
        <Arrowheads prefix={id} />
        <Box x={20} y={40} w={130} h={56} lines={["East"]} sub={[`price = ${s.east}`]} tone="accent" />
        <Box x={250} y={40} w={130} h={56} lines={["West"]} sub={[`price = ${s.west}`]} tone="accent" />
        <text x={200} y={28} textAnchor="middle" className="sys-sub">{s.linkUp ? "network link" : "link cut: partition"}</text>
        {s.linkUp ? (
          <line x1={152} y1={68} x2={248} y2={68} className="sys-arrow" />
        ) : (
          <g>
            <line x1={152} y1={68} x2={248} y2={68} className="sys-arrow" strokeDasharray="4 5" />
            <path d="M190,56 L210,80 M210,56 L190,80" className="sys-arrow-bad" strokeWidth={3} />
          </g>
        )}
        <Box x={250} y={150} w={130} h={34} lines={["client: read at West"]} />
        <line x1={300} y1={148} x2={300} y2={98} className="sys-arrow" markerEnd={m("plain")} />
        <line x1={330} y1={98} x2={330} y2={148} className="sys-arrow" markerEnd={m("plain")} />
        {s.reply !== null && (
          <>
            <Box x={4} y={150} w={240} h={34} lines={[s.reply]} tone={replyTone} />
            <line x1={249} y1={167} x2={245} y2={167} className="sys-arrow" />
          </>
        )}
      </svg>
      <div className="sys-controls" role="group" aria-label="Actions">
        <button type="button" className="button" onClick={() => setS(toggleLink)}>
          {s.linkUp ? "Cut link" : "Heal link"}
        </button>
        <button type="button" className="button" onClick={() => setS(write)}>
          Write 12 at East
        </button>
        <button type="button" className="button" onClick={() => setS((x) => read(x, mode))}>
          Read at West
        </button>
        <button type="button" className="button" onClick={() => setS(START)}>
          Reset
        </button>
      </div>
      <div className="sys-controls" role="group" aria-label="During a partition, favour">
        <span className="small muted">During a partition, favour:</span>
        <button type="button" className="button" aria-pressed={mode === "cp"} onClick={() => { setMode("cp"); setS((x) => ({ ...x, reply: null })); }}>
          Consistency (CP)
        </button>
        <button type="button" className="button" aria-pressed={mode === "ap"} onClick={() => { setMode("ap"); setS((x) => ({ ...x, reply: null })); }}>
          Availability (AP)
        </button>
      </div>
      <figcaption>
        <p className="small" aria-live="polite" style={{ margin: "0.5rem 0", textAlign: "center" }}>
          {s.note}
        </p>
        <p className="muted small sys-caption">
          Try: cut link, write 12 at East, read at West in each mode, then heal. The popular "pick any two of three"
          triangle misleads: partitions are not optional, so the real choice between consistency and availability is made
          only during a partition. With the link up, you get both.
        </p>
      </figcaption>
    </figure>
  );
}
