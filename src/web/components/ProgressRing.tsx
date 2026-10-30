/**
 * A ring split into coloured arcs by concept status: mastered, review,
 * learning, then not-yet-learned. The label in the middle is the share learned.
 */
interface Props {
  counts: { mastered: number; review: number; learning: number; total: number };
  size?: number;
  label: string;
}

export function ProgressRing({ counts, size = 64, label }: Props) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const total = Math.max(counts.total, 1);
  const segments = [
    { key: "mastered", value: counts.mastered },
    { key: "review", value: counts.review },
    { key: "learning", value: counts.learning },
  ];
  const learned = counts.mastered + counts.review + counts.learning;
  const percent = counts.total ? Math.round((learned / counts.total) * 100) : 0;

  let offset = 0;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${label}: ${learned} of ${counts.total} concepts learned (${counts.mastered} mastered)`}
      className="ring"
    >
      <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" strokeWidth={stroke} fill="none" />
      {segments.map((s) => {
        const length = (s.value / total) * circumference;
        const el = (
          <circle
            key={s.key}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            className={`ring-${s.key}`}
            strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
        offset += length;
        return s.value > 0 ? el : null;
      })}
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="ring-text">
        {counts.total ? `${percent}%` : "–"}
      </text>
    </svg>
  );
}
