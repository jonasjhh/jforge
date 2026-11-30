import {
  DAMAGE_TYPES,
  type Creature,
  type Skill,
  type SkillArea,
} from "./format";
import { resistancesFor } from "./traits";

// An estimate of how strong a creature is in a fight, shared by the
// battle's threat (@jforge/battle) and autob's power: each game passes
// its own tuning.
//
// Strength in a fight grows with how fast a unit deals damage times how
// much it takes to bring down, so the estimate is the square root of the
// two multiplied: twice the stats all round is twice the estimate.

/** A damage-over-time status as the estimate counts it. */
interface Ticking {
  power: number;
  ticks: number;
}

/** The numbers a game estimates with. */
export interface PowerTuning {
  /** Scales the estimate into the game's units. */
  scale: number;
  /** Lowest estimate: even a harmless unit takes up a cell and a turn. */
  min: number;
  /** The damage formula's K in K / (K + defence). */
  defenceK: number;
  poison: Ticking;
  ignite: Ticking;
  bleed: Ticking;
}

/** Bites that poison add this share of the poison's total damage. */
const ON_HIT_SHARE = 0.25;
/** How many foes an area usually catches. */
const AREA_REACH: Record<SkillArea, number> = {
  single: 1,
  line: 1.5,
  plus: 3,
  square: 4,
  row: 2.5,
  column: 2,
  reach: 2,
  wave: 3,
  near: 3,
};
/** A skill it can cast this many times on its MP counts in full. */
const FULL_CASTS = 4;
/**
 * Each support skill (heals, buffs, summons) multiplies offense by this
 * much more: keeping allies up is worth about as much as hitting.
 */
const SUPPORT_BONUS = 0.4;
const MAX_SUPPORT_BONUS = 1.6;
/** Durability of a unit that can revive: its fallen allies come back. */
const REVIVE_DURABILITY = 1.4;

/** Damage per action of a damaging skill, scaled by how often it can pay. */
function skillDamage(def: Creature, skill: Skill, t: PowerTuning): number {
  const { effect } = skill;
  let damage: number;
  if (effect.type === "strike") {
    const magic = effect.magicShare ?? 0;
    damage =
      (def.stats.attack * (1 - magic) + def.stats.magic * magic) * effect.power;
    if (effect.leaves === "ignite") {
      damage +=
        ON_HIT_SHARE * t.ignite.power * t.ignite.ticks * def.stats.attack;
    }
    if (effect.leaves === "bleed") {
      damage += ON_HIT_SHARE * t.bleed.power * t.bleed.ticks * def.stats.attack;
    }
    // Dual Strike: every hit. A Garrote's share of max HP depends on the
    // target, so it is left out.
    damage *= effect.hits ?? 1;
  } else if (effect.type === "damage" || effect.type === "shatter") {
    damage = def.stats.magic * effect.power;
  } else if (effect.type === "status" && effect.status.effect === "damage") {
    // Damage over time (Curse), counted like a weapon's on-hit poison.
    const { status } = effect;
    damage =
      ON_HIT_SHARE * def.stats[status.stat] * status.power * status.ticks;
  } else if (effect.type === "status" && effect.status.effect === "bomb") {
    // A delayed blast around its carrier: counted as a plus, cast slowly.
    const { status } = effect;
    damage = def.stats[status.stat] * status.power * AREA_REACH.plus * 0.75;
    if (skill.mpCost > 0) {
      damage *= Math.min(1, def.stats.maxMp / skill.mpCost / FULL_CASTS);
    }
    return damage;
  } else return 0;
  damage *= AREA_REACH[skill.area];
  // A split spell deals its total however many it catches.
  if (effect.type === "damage" && effect.split) {
    damage = Math.min(damage, def.stats.magic * effect.split);
  }
  if (skill.castTime) damage *= 0.75;
  if (skill.mpCost > 0) {
    const casts = def.stats.maxMp / skill.mpCost;
    damage *= Math.min(1, casts / FULL_CASTS);
  }
  return damage;
}

/** Damage per game time: its best action times its speed. */
export function offenceOf(def: Creature, t: PowerTuning): number {
  const { stats, weapon } = def;
  // How it holds its weapons: a one-hander's hit, and an off hand's.
  // Fists count speed beside attack.
  const hitStat = stats.attack + stats.speed * (weapon.speedShare ?? 0);
  let weaponDamage =
    hitStat * ((weapon.power ?? 1) + (def.offHand?.power ?? 0));
  const onHit = weapon.onHit;
  if (onHit?.effect === "damage") {
    weaponDamage +=
      ON_HIT_SHARE * onHit.power * onHit.ticks * stats[onHit.stat];
  }
  const skills = def.skills ?? [];
  const affordable = skills.filter((s) => s.mpCost <= stats.maxMp);
  // A blade it can coat (Poison Blade) poisons like a venomous bite.
  const coats = affordable.some(
    (s) => s.effect.type === "status" && s.effect.status.effect === "coat",
  );
  if (coats && onHit?.effect !== "damage") {
    weaponDamage +=
      ON_HIT_SHARE * t.poison.power * t.poison.ticks * stats.attack;
  }
  const best = Math.max(
    weaponDamage,
    ...affordable.map((s) => skillDamage(def, s, t)),
  );
  // Heals, buffs, summons and the like: anything but damage, movement and
  // the caster's own MP.
  const support = affordable.filter(
    (s) =>
      s.effect.type !== "teleport" &&
      s.effect.type !== "restoreMp" &&
      skillDamage(def, s, t) === 0,
  ).length;
  const bonus = Math.min(MAX_SUPPORT_BONUS, SUPPORT_BONUS * support);
  return best * (1 + bonus) * stats.speed;
}

/**
 * How much damage it takes to bring down: max HP, raised by defence and
 * spirit (the damage formula's K / (K + defence), averaged) and by its
 * resistances averaged over every damage type.
 */
export function durabilityOf(def: Creature, t: PowerTuning): number {
  const { stats } = def;
  const guard = 1 + (stats.defence + stats.spirit) / 2 / t.defenceK;
  const resistances = resistancesFor(def);
  const taken =
    DAMAGE_TYPES.reduce((sum, type) => sum + (resistances[type] ?? 1), 0) /
    DAMAGE_TYPES.length;
  // A side that can bring its fallen back has to be beaten twice.
  const revives = (def.skills ?? []).some(
    (s) => s.effect.type === "revive" && s.mpCost <= stats.maxMp,
  );
  // A shield blocks physical hits, about half of what it faces.
  const block = 1 / (1 - (def.block ?? 0) / 2);
  // Immune to everything would be unbeatable; cap it at 10x.
  return (
    (stats.maxHp * guard * block * (revives ? REVIVE_DURABILITY : 1)) /
    Math.max(0.1, taken)
  );
}

/** The estimate, rounded to a tenth, at least `t.min`. */
export function estimatePower(def: Creature, t: PowerTuning): number {
  const raw = t.scale * Math.sqrt(offenceOf(def, t) * durabilityOf(def, t));
  return Math.max(t.min, Math.round(raw * 10) / 10);
}
