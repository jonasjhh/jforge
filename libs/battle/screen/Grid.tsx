import {
  GRID_COLUMNS,
  isAlive,
  sameCell,
  unitAt,
  type BattleState,
  type Cell,
  type DamagePreview,
  type Side,
  type Unit,
} from "../engine";
import type { Hit } from "./hits";
import { EmptyCell } from "./EmptyCell";
import { UnitCell } from "./UnitCell";

interface GridProps {
  side: Side;
  state: BattleState;
  hits: Hit[];
  activeId: string | null;
  actorId: string | null;
  canTarget: (cell: Cell) => boolean;
  onTarget: (cell: Cell) => void;
  /** What tapping a target does, for screen readers: "Attack", "Heal". */
  actionName: string;
  /** Cells an area skill covers: the aimed preview, or the blast being shown. */
  area: Cell[];
  /** The aimed cell while previewing an area skill. */
  aim: Cell | null;
  /** Cells a delayed skill will hit when it lands. */
  incoming: Cell[];
  /** Units the chosen skill is most useful on, e.g. poisoned allies for Cure. */
  emphasize: (unit: Unit) => boolean;
  /** Long press (or right-click) on a unit: show its details. */
  onInspect: (unit: Unit) => void;
  /** Expected damage on a unit the current action would hit, if any. */
  preview: (unit: Unit) => DamagePreview | null;
  /** A unit that can't be singled out right now because of cover. */
  covered: (unit: Unit) => boolean;
  /** An empty cell a step to would end in cover. */
  coveredCell: (cell: Cell) => boolean;
}

// Enemies show their back row at the top; the party shows its front row at
// the top, so the two front rows face each other in the middle.
const ROW_ORDER: Record<Side, number[]> = {
  enemy: [2, 1, 0],
  player: [0, 1, 2],
};
const ROW_NAMES = ["Front", "Middle", "Back"];
const SIDE_NAMES: Record<Side, string> = { player: "Party", enemy: "Enemies" };

export function Grid({
  side,
  state,
  hits,
  activeId,
  actorId,
  canTarget,
  onTarget,
  actionName,
  area,
  aim,
  incoming,
  emphasize,
  onInspect,
  preview,
  covered,
  coveredCell,
}: GridProps) {
  return (
    <div
      className={`grid grid-${side}`}
      role="grid"
      aria-label={SIDE_NAMES[side]}
    >
      {ROW_ORDER[side].map((row) => {
        // A ground laid on the row (Firewall) burns whoever stands there.
        const fire = state.grounds.filter(
          (g) => g.side === side && g.row === row,
        );
        const burning = fire.map((g) => g.name).join(", ");
        return (
          <div
            className={`grid-row${fire.length > 0 ? " burning" : ""}`}
            role="row"
            key={row}
            aria-label={`${ROW_NAMES[row]} row${burning ? `, ${burning} burning` : ""}`}
            title={burning ? `${burning} burns here` : undefined}
          >
            {Array.from({ length: GRID_COLUMNS }, (_, col) => {
              const cell: Cell = { side, col, row };
              const unit = unitAt(state, cell);
              const targetable = canTarget(cell);
              const inArea = area.some((c) => sameCell(c, cell));
              const aimed = aim !== null && sameCell(aim, cell);
              const threatened = incoming.some((c) => sameCell(c, cell));
              const onClick = () => onTarget(cell);
              if (!unit) {
                const sheltered = coveredCell(cell);
                return (
                  <EmptyCell
                    key={col}
                    label={`${actionName} ${SIDE_NAMES[side]} column ${col + 1}, ${ROW_NAMES[row]?.toLowerCase()} row${sheltered ? ", covered" : ""}`}
                    targetable={targetable}
                    covered={sheltered}
                    inArea={inArea}
                    aimed={aimed}
                    incoming={threatened}
                    onClick={onClick}
                  />
                );
              }
              return (
                <UnitCell
                  key={col}
                  unit={unit}
                  hits={hits.filter((h) => h.unitId === unit.id)}
                  active={unit.id === activeId}
                  acting={unit.id === actorId}
                  targetable={targetable}
                  unreachable={
                    activeId !== null &&
                    side === "enemy" &&
                    isAlive(unit) &&
                    !targetable
                  }
                  inArea={inArea}
                  // An ally caught in an aimed area: friendly fire warning.
                  danger={
                    aim !== null &&
                    inArea &&
                    unit.side === "player" &&
                    isAlive(unit)
                  }
                  aimed={aimed}
                  incoming={threatened}
                  emphasized={emphasize(unit)}
                  time={state.time}
                  onClick={onClick}
                  onInspect={() => onInspect(unit)}
                  preview={preview(unit)}
                  covered={covered(unit)}
                  actionName={actionName}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
