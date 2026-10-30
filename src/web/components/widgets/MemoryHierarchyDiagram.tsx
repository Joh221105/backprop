/**
 * Static diagram of the memory hierarchy as a pyramid: registers, L1/L2/L3
 * cache, main memory and SSD storage, each with a rough size and access time
 * and the course's restaurant-kitchen analogy (hands, counter, fridge,
 * warehouse). Figures are approximate, for a modern desktop CPU.
 */
import "./sys.css";

type Level = { name: string; size: string; time: string; kitchen: string; width: number; fill: number };

const LEVELS: Level[] = [
  { name: "Registers", size: "under a few KB per core", time: "~1 cycle", kitchen: "hands", width: 40, fill: 40 },
  { name: "L1 cache", size: "tens of KB per core", time: "~4 cycles (~1 ns)", kitchen: "counter", width: 50, fill: 34 },
  { name: "L2 cache", size: "hundreds of KB to a few MB", time: "~10–20 cycles", kitchen: "counter", width: 60, fill: 28 },
  { name: "L3 cache", size: "several to tens of MB, shared", time: "~40–75 cycles", kitchen: "counter", width: 70, fill: 22 },
  { name: "Main memory (RAM)", size: "8–64 GB", time: "~200+ cycles (~100 ns)", kitchen: "fridge", width: 85, fill: 15 },
  { name: "Storage (SSD)", size: "hundreds of GB to TB", time: "tens to ~100 µs", kitchen: "warehouse", width: 100, fill: 8 },
];

export function MemoryHierarchyDiagram() {
  return (
    <figure className="widget sys-cq">
      <div className="sys-mem">
        <div className="sys-mem-side" aria-hidden="true">
          <b>▲</b>
          <span>faster, smaller, more expensive per byte</span>
        </div>
        <ol className="sys-mem-list" aria-label="Memory hierarchy, fastest and smallest first">
          {LEVELS.map((l) => (
            <li key={l.name} className="sys-mem-row">
              <div className="sys-mem-band-wrap">
                <div
                  className="sys-mem-band"
                  style={{
                    width: `${l.width}%`,
                    background: `color-mix(in oklab, var(--accent) ${l.fill}%, var(--surface))`,
                  }}
                >
                  {l.name}
                </div>
              </div>
              <div className="sys-mem-detail">
                <span>{l.size}</span>
                <span className="muted"> · {l.time}</span>
                <br />
                <span className="sys-mem-kitchen">kitchen: {l.kitchen}</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="sys-mem-side sys-mem-side-right" aria-hidden="true">
          <span>bigger, slower, cheaper per byte</span>
          <b>▼</b>
        </div>
      </div>
      <figcaption className="muted small sys-caption">
        Rough figures for a modern desktop CPU; real chips vary. The three cache levels together play the role of the
        counter by the stove. Each step down is roughly 3–10× slower, and the last step far more.
      </figcaption>
    </figure>
  );
}
