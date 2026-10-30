/**
 * Static decision-tree diagram for the course's ten-email example (5 spam,
 * 5 not). Left: the tree, root "contains a link?" (the "no" branch is a pure
 * leaf, 4/4 not spam), then a second question on capital letters. Right: the
 * same tree as axis-aligned boxes over a scatter of the emails.
 */
import "./ml.css";

type Email = { links: number; caps: number; spam: boolean };
const EMAILS: Email[] = [
  { links: 0, caps: 5, spam: false }, { links: 0, caps: 12, spam: false }, { links: 0, caps: 30, spam: false },
  { links: 0, caps: 45, spam: false }, { links: 2, caps: 8, spam: false },
  { links: 1, caps: 35, spam: true }, { links: 3, caps: 50, spam: true }, { links: 5, caps: 28, spam: true },
  { links: 6, caps: 42, spam: true }, { links: 4, caps: 55, spam: true },
];
const CAPS_CUT = 20;
const predict = (e: Email) => (e.links >= 1 && e.caps > CAPS_CUT); // true = spam
const count = (pred: (e: Email) => boolean) => {
  const group = EMAILS.filter(pred);
  return { n: group.length, spam: group.filter((e) => e.spam).length };
};
const noLink = count((e) => e.links === 0);
const linkManyCaps = count((e) => e.links >= 1 && e.caps > CAPS_CUT);
const linkFewCaps = count((e) => e.links >= 1 && e.caps <= CAPS_CUT);

function Node({ x, y, w, text, kind = "node" }: { x: number; y: number; w: number; text: string; kind?: "node" | "spam" | "ham" }) {
  const cls = kind === "node" ? "ml-node" : kind === "spam" ? "ml-leaf-spam" : "ml-leaf-ham";
  return (
    <g className={cls}>
      <rect x={x - w / 2} y={y - 15} width={w} height={30} rx={kind === "node" ? 4 : 14} />
      <text x={x} y={y + 4} textAnchor="middle">{text}</text>
    </g>
  );
}

// Partition panel scales: links -0.6..7, capitals 0..60
const PW = 300, PH = 250, M = { l: 40, r: 10, t: 22, b: 34 };
const px = (v: number) => M.l + ((v + 0.6) / 7.6) * (PW - M.l - M.r);
const py = (v: number) => M.t + (1 - v / 60) * (PH - M.t - M.b);

export function DecisionTreeDiagram() {
  return (
    <figure className="widget">
      <div className="ml-two-panel">
        <svg viewBox="0 0 300 240" className="ml-svg" role="img"
          aria-label={`Decision tree. Root question: contains a link? No: leaf not spam (${noLink.n - noLink.spam}/${noLink.n}). Yes: more than ${CAPS_CUT} capital letters? Yes: leaf spam (${linkManyCaps.spam}/${linkManyCaps.n}). No: leaf not spam (${linkFewCaps.n - linkFewCaps.spam}/${linkFewCaps.n}).`}>
          <path d="M150,45 L64,105 M150,45 L210,105 M210,135 L120,195 M210,135 L250,195" className="ml-edge" />
          <text x={100} y={70} className="ml-muted-text">no</text>
          <text x={188} y={70} className="ml-muted-text">yes</text>
          <text x={148} y={160} className="ml-muted-text">no</text>
          <text x={236} y={160} className="ml-muted-text">yes</text>
          <Node x={150} y={30} w={150} text="contains a link?" />
          <Node x={64} y={120} w={124} text={`not spam (${noLink.n - noLink.spam}/${noLink.n})`} kind="ham" />
          <Node x={210} y={120} w={168} text={`more than ${CAPS_CUT} capitals?`} />
          <Node x={120} y={210} w={124} text={`not spam (${linkFewCaps.n - linkFewCaps.spam}/${linkFewCaps.n})`} kind="ham" />
          <Node x={250} y={210} w={96} text={`spam (${linkManyCaps.spam}/${linkManyCaps.n})`} kind="spam" />
        </svg>

        <svg viewBox={`0 0 ${PW} ${PH}`} className="ml-svg" role="img"
          aria-label={`The same tree as boxes over a scatter of the ten emails, links across and capital letters up. A vertical wall between 0 and 1 links, then a horizontal wall at ${CAPS_CUT} capitals on the right side. Every email falls in the box of its own class.`}>
          <rect x={px(-0.6)} y={py(60)} width={px(0.5) - px(-0.6)} height={py(0) - py(60)} className="ml-region-ham" />
          <rect x={px(0.5)} y={py(60)} width={px(7) - px(0.5)} height={py(CAPS_CUT) - py(60)} className="ml-region-spam" />
          <rect x={px(0.5)} y={py(CAPS_CUT)} width={px(7) - px(0.5)} height={py(0) - py(CAPS_CUT)} className="ml-region-ham" />
          <line x1={px(0.5)} x2={px(0.5)} y1={py(0)} y2={py(60)} className="ml-split-line" />
          <line x1={px(0.5)} x2={px(7)} y1={py(CAPS_CUT)} y2={py(CAPS_CUT)} className="ml-split-line" />
          <text x={px(2)} y={py(56) + 4} textAnchor="middle" className="ml-title">spam</text>
          <text x={px(4.5)} y={py(10) + 4} textAnchor="middle" className="ml-title">not spam</text>
          <text x={px(-0.05)} y={py(57) + 4} textAnchor="middle" className="ml-title">not</text>
          {EMAILS.map((e, i) =>
            e.spam ? (
              <rect key={i} x={px(e.links) - 5} y={py(e.caps) - 5} width={10} height={10} className="ml-spam-pt" />
            ) : (
              <circle key={i} cx={px(e.links)} cy={py(e.caps)} r={5.5} className="ml-ham-pt" />
            ),
          )}
          {[0, 2, 4, 6].map((v) => <text key={v} x={px(v)} y={PH - M.b + 14} textAnchor="middle" className="ml-tick">{v}</text>)}
          {[0, 20, 40, 60].map((v) => <text key={v} x={M.l - 5} y={py(v) + 4} textAnchor="end" className="ml-tick">{v}</text>)}
          <text x={PW - M.r} y={PH - 3} textAnchor="end" className="ml-muted-text">number of links</text>
          <text x={M.l - 5} y={12} className="ml-muted-text">capital letters</text>
        </svg>
      </div>
      <figcaption className="muted small">
        ■ spam ● not spam. Each question adds one straight wall; every email lands in a box whose prediction matches it
        ({EMAILS.filter((e) => predict(e) === e.spam).length}/{EMAILS.length} correct).
      </figcaption>
    </figure>
  );
}
