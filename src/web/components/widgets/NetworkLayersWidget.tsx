/**
 * Network layers with an encapsulation step-through. Left: the 7 OSI bands
 * with examples, and the TCP/IP model's 4 layers bracketed beside them.
 * Right: an HTTP message gains a TCP header, an IP header, then an Ethernet
 * header and trailer on the way down, and loses them in reverse on the way up.
 */
import { useState } from "react";
import "./sys.css";

const OSI = [
  { n: 7, name: "Application", ex: "HTTP, DNS" },
  { n: 6, name: "Presentation", ex: "data formats, encryption" },
  { n: 5, name: "Session", ex: "keeping a conversation open" },
  { n: 4, name: "Transport", ex: "TCP, UDP, port numbers" },
  { n: 3, name: "Network", ex: "IP addresses, routers" },
  { n: 2, name: "Data link", ex: "Ethernet, Wi-Fi, MAC addresses, switches" },
  { n: 1, name: "Physical", ex: "cables, radio waves" },
];
// TCP/IP layers: label and the OSI rows they cover (row index 0 = layer 7).
const TCPIP = [
  { name: "Application", rows: [0, 3] },
  { name: "Transport", rows: [3, 4] },
  { name: "Internet", rows: [4, 5] },
  { name: "Link", rows: [5, 7] },
];

type Seg = "eth" | "ip" | "tcp" | "http" | "trailer";
type Step = { side: "Sending computer" | "Receiving computer"; layer: number; segs: Seg[] | "bits"; text: string };

const STEPS: Step[] = [
  { side: "Sending computer", layer: 7, segs: ["http"], text: "The browser writes an HTTP request." },
  { side: "Sending computer", layer: 4, segs: ["tcp", "http"], text: "TCP adds a header with port numbers (which program)." },
  { side: "Sending computer", layer: 3, segs: ["ip", "tcp", "http"], text: "IP adds a header with the source and destination IP addresses (which machine)." },
  { side: "Sending computer", layer: 2, segs: ["eth", "ip", "tcp", "http", "trailer"], text: "Ethernet adds a header with MAC addresses and a trailer with an error check: now it is a frame." },
  { side: "Sending computer", layer: 1, segs: "bits", text: "The frame leaves as bits: electrical signals on a cable, or radio waves." },
  { side: "Receiving computer", layer: 2, segs: ["eth", "ip", "tcp", "http", "trailer"], text: "The receiver turns signals back into a frame and checks the Ethernet header and trailer." },
  { side: "Receiving computer", layer: 3, segs: ["ip", "tcp", "http"], text: "Ethernet header and trailer removed; IP checks the packet is addressed to this machine." },
  { side: "Receiving computer", layer: 4, segs: ["tcp", "http"], text: "IP header removed; TCP reads the port and hands the data to the right program." },
  { side: "Receiving computer", layer: 7, segs: ["http"], text: "TCP header removed; the web server reads the original HTTP request." },
];

const SEG_TEXT: Record<Seg, string> = {
  eth: "Ethernet hdr: MACs",
  ip: "IP hdr: addresses",
  tcp: "TCP hdr: ports",
  http: "GET /index.html",
  trailer: "Eth trailer",
};

export function NetworkLayersWidget() {
  const [i, setI] = useState(0);
  const step = STEPS[i]!;

  return (
    <figure className="widget sys-cq">
      <div className="sys-osi">
        <div className="sys-osi-stack" role="list" aria-label="OSI layers, with the TCP/IP layers beside them">
          {OSI.map((l, row) => (
            <div key={l.n} role="listitem" className={`sys-osi-band${l.n === step.layer ? " sys-osi-active" : ""}`} style={{ gridColumn: 1, gridRow: row + 1 }}>
              <b>
                {l.n} {l.name}
              </b>
              <span>{l.ex}</span>
            </div>
          ))}
          {TCPIP.map((t) => (
            <div key={t.name} className="sys-osi-tcpip" style={{ gridColumn: 2, gridRow: `${t.rows[0]! + 1} / ${t.rows[1]! + 1}` }}>
              TCP/IP: {t.name}
            </div>
          ))}
        </div>
        <div className="sys-osi-packet">
          <div className="sys-osi-side">
            {step.side} · layer {step.layer} {step.side === "Sending computer" ? "↓" : "↑"}
          </div>
          {step.segs === "bits" ? (
            <div className="sys-osi-bits">bits: 01001000 01010100 01010100 01010000 …</div>
          ) : (
            <div className="sys-osi-frame">
              {step.segs.map((s) => (
                <span key={s} className={`sys-osi-seg sys-osi-seg-${s === "trailer" ? "eth" : s}`}>
                  {SEG_TEXT[s]}
                </span>
              ))}
            </div>
          )}
          <p aria-live="polite" style={{ margin: "0.4rem 0" }}>
            Step {i + 1} of {STEPS.length}: {step.text}
          </p>
          <div className="sys-controls" style={{ justifyContent: "flex-start" }}>
            {/* aria-disabled (not disabled) so keyboard focus is never lost at either end */}
            <button type="button" className="button" onClick={() => setI(Math.max(0, i - 1))} aria-disabled={i === 0}>
              ← Back
            </button>
            <button type="button" className="button primary" onClick={() => setI(i === STEPS.length - 1 ? 0 : i + 1)}>
              {i === STEPS.length - 1 ? "Start over" : "Next step →"}
            </button>
          </div>
        </div>
      </div>
      <figcaption className="muted small sys-caption">
        Step through to watch each layer wrap the data in its own header on the way down and unwrap it on the way up.
        Layers 5 and 6 have no separate header here: in the TCP/IP model the application handles them. OSI is the teaching
        map; the internet runs on TCP/IP.
      </figcaption>
    </figure>
  );
}
