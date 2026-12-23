import { charged } from "./charge";
import { thrown } from "./thrown";
import { blinked } from "./blink";
import { bleedOutAmount } from "./garrote";
import { strikePower, strikeType } from "./strikeHit";
import {
  expectedDamage,
  expectedEdge,
  resistance,
  wouldKnockOut,
} from "./damage";
import { ambushPower } from "./stealth";
import { spellPower } from "./status";
import { executePreview } from "./execute";
import { parries } from "./parry";
import type { Cell, DamageType, Skill, Unit } from "./types";

/** What a hit on one target would likely do, for the targeting UI. */
export interface DamagePreview {
  /** Expected damage, before any shield. */
  amount: number;
  /** The target's resistance to the hit's type: 2 weak, 0.5 resists. */
  multiplier: number;
  /** The expected hit would knock it out (after its shield, if no lifeline). */
  knocksOut: boolean;
}

/**
 * The expected damage of `attacker`'s weapon attack (no skill) or damaging
 * skill on `target`, or null for skills that deal no damage. Leaves out
 * the random spread and collisions from pushes. A charge is previewed from
 * the front row. `shared` is how many units the skill hits, for a split
 * spell, and `aim` the aimed cell, for a spell weaker off it. Dual Strike
 * counts every hit, Bleed Out its burst too. A blow the target would
 * parry deals nothing.
 */
export function previewDamage(
  attacker: Unit,
  target: Unit,
  skill?: Skill,
  shared = 1,
  aim?: Cell,
): DamagePreview | null {
  // The first damaging action out of stealth is an ambush.
  const ambush = ambushPower(attacker);
  const effect = skill?.effect;
  let hit: ["physical" | "magical" | "flat", number, DamageType];
  if (
    (!effect || effect.type === "strike") &&
    parries(attacker, target, skill)
  ) {
    return {
      amount: 0,
      multiplier: resistance(
        target,
        effect?.type === "strike"
          ? strikeType(attacker, effect)
          : attacker.weapon.damageType,
      ),
      knocksOut: false,
    };
  }
  if (effect?.type === "strike" && effect.execute) {
    return executePreview(target, strikeType(attacker, effect));
  }
  if (!effect) hit = ["physical", ambush, attacker.weapon.damageType];
  else if (effect.type === "strike") {
    hit = [
      "physical",
      strikePower(attacker, target, skill!, effect) * ambush,
      strikeType(attacker, effect),
    ];
  } else if (effect.type === "damage") {
    hit = [
      effect.flat ? "flat" : "magical",
      spellPower(effect, target, shared, attacker, aim) * ambush,
      effect.element,
    ];
  } else if (effect.type === "shatter") {
    hit = ["magical", effect.power, effect.element];
  } else return null;

  const [delivery, power, damageType] = hit;
  const defenceShare =
    effect?.type === "strike" ? 1 - (effect.armourPierce ?? 0) : 1;
  // A charge strikes from the front row it runs to, a blink from the
  // front-row cell in the target's column, and a throw as a ranged
  // weapon, which rows don't scale.
  const from =
    effect?.type === "strike" && effect.advance
      ? charged(attacker)
      : effect?.type === "strike" && effect.blink
        ? blinked(attacker, target)
        : effect?.type === "strike" && effect.thrown
          ? thrown(attacker)
          : attacker;
  // Part of a strike may be magic (Umbral Sweep); a wave fades by its
  // rows instead of melee row scaling.
  const magic = effect?.type === "strike" ? (effect.magicShare ?? 0) : 0;
  const byRow = skill?.area !== "wave";
  const hits = effect?.type === "strike" ? (effect.hits ?? 1) : 1;
  // Bleed Out adds its target's Garrote, all at once.
  const burst =
    effect?.type === "strike" && effect.bleedOut
      ? bleedOutAmount(target, effect.bleedOut)
      : 0;
  const perHit =
    expectedDamage(
      from,
      target,
      delivery,
      power * (1 - magic),
      damageType,
      defenceShare,
      byRow,
      effect?.type === "strike" && effect.byDefence ? "defence" : "attack",
    ) +
    (magic > 0
      ? expectedDamage(from, target, "magical", power * magic, damageType)
      : 0);
  const edge =
    delivery === "physical" && perHit > 0 ? expectedEdge(attacker, target) : 0;
  const amount = perHit * hits + burst + edge;
  return {
    amount,
    multiplier: resistance(target, damageType),
    knocksOut: wouldKnockOut(target, amount),
  };
}
