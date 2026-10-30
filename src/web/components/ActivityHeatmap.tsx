/**
 * Review heatmap for the last 90 days (PRD: Dashboard stats). One column per
 * week, one row per weekday; darker cells mean more answers that study day.
 *
 * Magnitude, so a single-hue sequential ramp (derived from --accent, which
 * has its own light and dark values) with an empty level for zero. Every cell
 * has a tooltip, and a table view lists the same numbers for screen readers.
 */
import { useState } from "react";
import { startOfStudyDay, studyDayKey } from "../../core/review/day.ts";

const DAYS = 91; // 13 full weeks
const CELL = 13;
const GAP = 2;
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];

interface Day {
  key: string;
  date: Date;
  count: number;
}

export function ActivityHeatmap({ activity, now }: { activity: Record<string, number>; now: Date }) {
  const [hover, setHover] = useState<Day | null>(null);

  // Lay out 13 weeks ending today; columns start on Monday.
  const today = startOfStudyDay(now);
  const mondayOffset = (today.getDay() + 6) % 7; // 0 = Monday
  const first = new Date(today);
  first.setDate(first.getDate() - (DAYS - 7) - mondayOffset);
  const days: Day[] = [];
  for (const d = new Date(first); d <= today; d.setDate(d.getDate() + 1)) {
    const key = studyDayKey(new Date(d.getTime() + 12 * 3600 * 1000)); // midday avoids day-boundary edge cases
    days.push({ key, date: new Date(d), count: activity[key] ?? 0 });
  }

  const max = Math.max(0, ...days.map((d) => d.count));
  const level = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil((count / Math.max(max, 1)) * 4)));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const activeDays = days.filter((d) => d.count > 0).length;
  const weeks = Math.ceil(days.length / 7);
  const label = (d: Day) =>
    `${d.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}: ${d.count} answer${d.count === 1 ? "" : "s"}`;

  return (
    <figure className="heatmap">
      <div className="heatmap-plot">
        <svg
          viewBox={`0 0 ${30 + weeks * (CELL + GAP)} ${7 * (CELL + GAP)}`}
          role="img"
          aria-label={`Study activity over the last 13 weeks: ${total} answers on ${activeDays} days.`}
          onMouseLeave={() => setHover(null)}
        >
          {WEEKDAY_LABELS.map((text, row) =>
            text ? (
              <text key={row} x={0} y={row * (CELL + GAP) + CELL - 2} className="heatmap-axis">
                {text}
              </text>
            ) : null,
          )}
          {days.map((d, i) => {
            const col = Math.floor(i / 7);
            const row = i % 7;
            return (
              <rect
                key={d.key + i}
                x={30 + col * (CELL + GAP)}
                y={row * (CELL + GAP)}
                width={CELL}
                height={CELL}
                rx={3}
                className={`heat heat-${level(d.count)}${hover?.key === d.key ? " heat-hover" : ""}`}
                onMouseEnter={() => setHover(d)}
              >
                <title>{label(d)}</title>
              </rect>
            );
          })}
        </svg>
        <div className="heatmap-tip small" aria-hidden="true">
          {hover ? label(hover) : " "}
        </div>
      </div>
      <figcaption className="heatmap-legend small">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`heat-swatch heat-${l}`} aria-hidden="true" />
        ))}
        <span>More</span>
        <span className="muted">
          · {total} answers on {activeDays} of the last {days.length} days
        </span>
      </figcaption>
      <details className="heatmap-table">
        <summary className="small">Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Answers</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((d) => d.count > 0)
              .reverse()
              .map((d) => (
                <tr key={d.key}>
                  <td>{d.date.toLocaleDateString()}</td>
                  <td>{d.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {activeDays === 0 && <p className="muted small">No answers yet.</p>}
      </details>
    </figure>
  );
}
