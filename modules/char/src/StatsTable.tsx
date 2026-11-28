import { STAT_NAMES, type StatName, type Stats } from "@jforge/rules/core";
import { STAT_LABELS } from "./labels";

interface StatsTableProps {
  stats: Stats;
  /** With gear on, when given: the bar grows by what the gear adds. */
  total?: Stats;
  /** Each stat's full bar (see statScale). */
  scale: Stats;
}

const share = (value: number, top: number) =>
  `${Math.max(0, Math.min(100, (value / top) * 100))}%`;

/** A signed difference: "+3", "−2". */
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/**
 * Stats as bars against the strongest in the codex; with `total`, the
 * gear's share in its own colour and the base beside the total.
 */
export function StatsTable({ stats, total, scale }: StatsTableProps) {
  const row = (stat: StatName) => {
    const base = stats[stat];
    const value = total ? total[stat] : base;
    const gained = value - base;
    return (
      <tr key={stat}>
        <th scope="row">{STAT_LABELS[stat]}</th>
        <td className="bar-cell">
          <span className={`bar stat-${stat}`}>
            <span
              className="bar-base"
              style={{ width: share(Math.min(base, value), scale[stat]) }}
            />
            {gained > 0 && (
              <span
                className="bar-gear"
                style={{ width: share(gained, scale[stat]) }}
              />
            )}
          </span>
        </td>
        <td className="stat-value">
          {value}
          {gained !== 0 && (
            <span className={`stat-gain ${gained > 0 ? "good" : "bad"}`}>
              {" "}
              {base} {signed(gained)}
            </span>
          )}
        </td>
      </tr>
    );
  };
  return (
    <table className="stats" aria-label="Stats">
      <thead className="visually-hidden">
        <tr>
          <th scope="col">Stat</th>
          <th scope="col">Bar</th>
          <th scope="col">{total ? "With gear" : "Level 1"}</th>
        </tr>
      </thead>
      <tbody>{STAT_NAMES.map(row)}</tbody>
    </table>
  );
}
