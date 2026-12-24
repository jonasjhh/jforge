import type { CSSProperties } from "react";
import {
  GAUGE_FULL,
  hasStatus,
  isAlive,
  isTaunting,
  type Casting,
  type DamagePreview,
  type Unit,
} from "../engine";
import { previewClasses, previewLabel, previewText } from "./labels";
import { Portrait } from "@jforge/look";
import type { Hit } from "./hits";
import { useLongPress } from "./useLongPress";
import { CoverMark } from "./CoverMark";

/** How far a cast has come, from 0 to 1. */
function castProgress(casting: Casting, time: number): number {
  const total = casting.readyAt - casting.startedAt;
  return total > 0 ? Math.min(1, (time - casting.startedAt) / total) : 1;
}

/** A unit on the board, with its gauges, marks and what a tap does. */
interface UnitCellProps {
  unit: Unit;
  hits: Hit[];
  active: boolean;
  acting: boolean;
  targetable: boolean;
  /** An enemy the active party member cannot target right now. */
  unreachable: boolean;
  inArea: boolean;
  danger: boolean;
  aimed: boolean;
  incoming: boolean;
  emphasized: boolean;
  /** Game time now, for the cast bar of a casting unit. */
  time: number;
  onClick: () => void;
  onInspect: () => void;
  preview: DamagePreview | null;
  /** Can't be singled out because of cover: show a shield, not its bars. */
  covered: boolean;
  actionName: string;
}

export function UnitCell({
  unit,
  hits,
  active,
  acting,
  targetable,
  unreachable,
  inArea,
  danger,
  aimed,
  incoming,
  emphasized,
  time,
  onClick,
  onInspect,
  preview,
  covered,
  actionName,
}: UnitCellProps) {
  const { consumeClick, ...press } = useLongPress(onInspect);
  const alive = isAlive(unit);
  const hp = unit.hp / unit.base.maxHp;
  // Effects over time and timed modifiers (Haste, Slow) as small badges.
  const badges = [
    ...(unit.summonedBy && !unit.obstacle
      ? [{ name: "Summon", kind: "summon" }]
      : []),
    ...(unit.taunts ? [{ name: "Provoking", kind: "taunt" }] : []),
    ...unit.statuses.map((st) => ({
      name:
        st.effect === "shield" || st.effect === "frostArmour"
          ? `${st.name} ${st.amount}`
          : st.name,
      kind: st.effect,
    })),
    ...unit.modifiers
      .filter((mod) => mod.expiresAt !== undefined)
      .map((mod) => ({
        name: mod.source,
        kind: mod.harmful ? "debuff" : "buff",
      })),
  ];
  const classes = [
    "cell",
    "unit",
    alive ? "" : "down",
    active ? "active" : "",
    acting ? "acting" : "",
    targetable ? "targetable" : "",
    unreachable ? "unreachable" : "",
    inArea ? "in-area" : "",
    danger ? "danger" : "",
    aimed ? "aimed" : "",
    incoming ? "incoming" : "",
    unit.casting ? "casting" : "",
    unit.defending ? "defending" : "",
    emphasized ? "emphasized" : "",
    covered ? "covered" : "",
    unit.obstacle ? "boulder" : "",
    hasStatus(unit, "stealth") || hasStatus(unit, "smoke") ? "stealthed" : "",
    isTaunting(unit) ? "taunting" : "",
    hasStatus(unit, "petrify") ? "petrified" : "",
    hits.some((h) => h.kind === "damage") ? "hit" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span
        className="unit-name"
        style={{ "--chars": unit.name.length } as CSSProperties}
      >
        {unit.name}
      </span>
      {badges.length > 0 && (
        <span className="statuses">
          {badges.map((b) => (
            <span
              key={b.name}
              className={`status status-${b.kind}`}
              title={b.name}
            >
              {b.name}
            </span>
          ))}
        </span>
      )}
      <span
        className="bar hp"
        aria-label={`HP ${unit.hp} of ${unit.base.maxHp}`}
      >
        <span
          style={{ width: `${hp * 100}%` }}
          className={hp < 0.3 ? "low" : ""}
        />
        <span className="unit-hp" aria-hidden="true">
          {alive ? unit.hp : "KO"}
        </span>
      </span>
      <span className="unit-foot">
        <Portrait defId={unit.portrait ?? unit.defId} />
        <span className="unit-foot-bars">
          {unit.skills.length > 0 && unit.base.maxMp > 0 && (
            <span
              className="bar mp"
              aria-label={`MP ${unit.mp} of ${unit.base.maxMp}`}
            >
              <span
                style={{ width: `${(unit.mp / unit.base.maxMp) * 100}%` }}
              />
            </span>
          )}
          {unit.obstacle ? null : unit.casting ? (
            <span
              className="bar cast"
              aria-label={`Casting ${unit.casting.skillName}`}
            >
              <span
                style={{ width: `${castProgress(unit.casting, time) * 100}%` }}
              />
            </span>
          ) : (
            <span className="bar gauge" aria-hidden="true">
              <span
                style={{
                  width: `${(Math.max(0, unit.gauge) / GAUGE_FULL) * 100}%`,
                }}
                className={unit.gauge >= GAUGE_FULL ? "full" : ""}
              />
            </span>
          )}
        </span>
      </span>
      {covered && <CoverMark label={`${unit.name} is covered`} />}
      {preview && <PreviewBadge preview={preview} />}
      {hits.map((h) => (
        <span
          className={`damage ${h.kind} ${h.tag ?? ""} ${h.overTime ? "over-time" : ""}`}
          key={h.key}
        >
          {h.tag && <span className="damage-tag">{h.tag}</span>}
          {h.kind === "heal" ? `+${h.amount}` : h.amount}
        </span>
      ))}
    </>
  );

  return targetable ? (
    <button
      type="button"
      className={classes}
      role="gridcell"
      onClick={() => {
        // The click that ends a long press only opened the details.
        if (!consumeClick()) onClick();
      }}
      aria-label={`${actionName} ${unit.name}${preview ? `, ${previewText(preview)}` : ""}`}
      {...press}
    >
      {content}
    </button>
  ) : (
    <div className={classes} role="gridcell" {...press}>
      {content}
    </div>
  );
}

/** Expected damage on a target: gold if weak, grey if resisted, red if KO. */
function PreviewBadge({ preview: p }: { preview: DamagePreview }) {
  return (
    <span className={previewClasses(p)} aria-hidden="true">
      {previewLabel(p)}
    </span>
  );
}
