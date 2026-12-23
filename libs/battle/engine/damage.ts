import { defenceFactor } from "@jforge/rules/core";
import { strengthOn } from "./strengths";
import { passDamage, splitDamage } from "./soulLink";
import { bombOn, explode } from "./bomb";
import { cellOf } from "./grid";
import { nextRandom } from "./rng";
import { dropReady, vanish } from "./units";
import { stanceFactor } from "./stance";
import { spearWallFactor } from "./spearWall";
import { effectiveStat, hasStatus, statusOf } from "./stats";
import { shiftBack } from "./shapeshift";
import { rearm } from "./disarm";
import type {
  BattleEvent,
  BattleState,
  DamageType,
  StatName,
  Status,
  Unit,
  Weapon,
} from "./types";

const VARIANCE = 0.1;

/** A hit about to land: its amount and what the target's resistance did. */
export interface Hit {
  amount: number;
  damageType: DamageType;
  multiplier: number;
  /** A shield blocked it: it does nothing (see applyDamage). */
  blocked?: boolean;
}

/** The target's multiplier for a damage type (1 if not listed). */
/**
 * Everything the attacker's own statuses do to its hits: their `dealt`
 * strengths (Weaken, Blessing) multiplied.
 */
export function dealtFactor(attacker: Unit): number {
  return strengthOn(attacker, "dealt");
}

/**
 * The target's multiplier for `type`: its resistance, times the `taken`
 * strengths of its statuses (Expose, Blessing, Petrify). Immune stays
 * immune.
 */
export function resistance(target: Unit, type: DamageType): number {
  const base = target.resistances[type] ?? 1;
  return base * strengthOn(target, "taken");
}

/**
 * raw x K / (K + defence) x resistance x stance x random(0.9..1.1). At
 * least 1, unless the target is immune (multiplier 0).
 */
function mitigate(
  state: BattleState,
  raw: number,
  defence: number,
  target: Unit,
  damageType: DamageType,
): Hit {
  const variance = 1 - VARIANCE + nextRandom(state) * VARIANCE * 2;
  const multiplier = resistance(target, damageType);
  const amount =
    multiplier === 0
      ? 0
      : Math.max(
          1,
          Math.round(
            raw *
              defenceFactor(defence) *
              multiplier *
              stanceFactor(target) *
              variance,
          ),
        );
  return { amount, damageType, multiplier };
}

/** Melee damage dealt from each row (front, middle, back). */
export const ROW_DEALT = [1, 0.75, 0.5];
/** Melee damage taken in each row (front, middle, back). */
export const ROW_TAKEN = [1, 0.75, 0.5];

/**
 * How rows scale a weapon hit: for melee, the attacker's row times the
 * target's row (a back-row swordsman hitting the back row deals x0.25).
 * Ranged weapons ignore rows, and a flying unit's melee hits ignore them,
 * as do melee hits on one.
 */
export function rowFactor(
  attacker: Unit,
  target: Unit,
  weapon: Weapon = attacker.weapon,
): number {
  if (weapon.kind !== "melee") return 1;
  if (weapon.flying || target.weapon.flying) return 1;
  return (
    (ROW_DEALT[attacker.position.row] ?? 1) *
    (ROW_TAKEN[target.position.row] ?? 1)
  );
}

/**
 * `weapon` as it strikes `target`: a staff (`close`) swung as a melee
 * weapon of its close type when its holder is in the front row and the
 * target in the enemy's front row within a column of it.
 */
function heldAt(weapon: Weapon, attacker: Unit, target: Unit): Weapon {
  if (!weapon.close) return weapon;
  const close =
    attacker.position.row === 0 &&
    target.position.row === 0 &&
    Math.abs(attacker.position.col - target.position.col) <= 1;
  return close
    ? { ...weapon, kind: "melee", damageType: weapon.close }
    : weapon;
}

/**
 * The type a hit of `weapon` deals `target`: `asked` when a skill or a
 * collision names one; otherwise the weapon's, or for a weapon with
 * other types (a halberd) whichever the target takes most from.
 */
function hitType(
  weapon: Weapon,
  target: Unit,
  asked: DamageType,
  own: DamageType,
): DamageType {
  if (asked !== own) return asked;
  if (!weapon.bestOf) return weapon.damageType;
  return [weapon.damageType, ...weapon.bestOf].reduce((best, type) =>
    resistance(target, type) > resistance(target, best) ? type : best,
  );
}

/** What a weapon's hit counts: `stat`, plus speed for fists. */
function hitStat(attacker: Unit, weapon: Weapon, stat: StatName): number {
  const speed =
    stat === "attack" && weapon.speedShare
      ? effectiveStat(attacker, "speed") * weapon.speedShare
      : 0;
  return Math.max(0, effectiveStat(attacker, stat)) + speed;
}

/**
 * The defence a hit meets, of which `share` counts; one below 0 (Brittle
 * Armour) counts whole, so piercing armour never helps the target.
 */
function defenceMet(target: Unit, share: number): number {
  const defence = effectiveStat(target, "defence");
  return defence > 0 ? defence * share : defence;
}

/** What True Flight adds to a hit of `weapon`, if it is a ranged one. */
function shotFactor(attacker: Unit, weapon: Weapon): number {
  return weapon.kind === "ranged" ? strengthOn(attacker, "shots") : 1;
}

/**
 * A hit without the random spread: weapon hits (physical, scaled by rows)
 * use attack against defence, spells (magical) magic against spirit, and
 * a flat one (an item) its power alone against spirit.
 * `defenceShare` is how much of the defence counts (Armour Pierce: 0.5);
 * `byRow` whether melee rows scale a physical hit; `stat` what a physical
 * hit counts in place of attack (Shield Slam: defence).
 */
export function expectedDamage(
  attacker: Unit,
  target: Unit,
  delivery: "physical" | "magical" | "flat",
  power: number,
  damageType: DamageType,
  defenceShare = 1,
  byRow = true,
  stat: StatName = "attack",
): number {
  const weapon = heldAt(attacker.weapon, attacker, target);
  const type =
    delivery === "physical"
      ? hitType(weapon, target, damageType, attacker.weapon.damageType)
      : damageType;
  const multiplier = resistance(target, type);
  if (multiplier === 0) return 0;
  const raw =
    delivery === "physical"
      ? hitStat(attacker, weapon, stat) *
        (weapon.power ?? 1) *
        (1 - (target.block ?? 0)) *
        (byRow ? rowFactor(attacker, target, weapon) : 1) *
        shotFactor(attacker, weapon) *
        defenceFactor(defenceMet(target, defenceShare))
      : (delivery === "flat" ? 1 : effectiveStat(attacker, "magic")) *
        defenceFactor(effectiveStat(target, "spirit"));
  return Math.max(
    1,
    Math.round(
      raw * power * multiplier * stanceFactor(target) * dealtFactor(attacker),
    ),
  );
}

/** What an Arcane Edge on `attacker` adds to a weapon hit on `target`. */
export function expectedEdge(attacker: Unit, target: Unit): number {
  const edge = statusOf(attacker, "arcaneEdge");
  if (!edge) return 0;
  return expectedDamage(attacker, target, "flat", edge.amount, "arcane");
}

/**
 * A weapon attack without the random spread, for the AI to plan with:
 * the main hand's hit, the off hand's after it and an Arcane Edge.
 */
export function expectedPhysicalDamage(attacker: Unit, target: Unit): number {
  const main = expectedDamage(
    attacker,
    target,
    "physical",
    1,
    attacker.weapon.damageType,
  );
  const edge = main > 0 ? expectedEdge(attacker, target) : 0;
  const off = attacker.offHand;
  if (!off) return main + edge;
  return (
    main +
    edge +
    expectedDamage(
      attacker,
      target,
      "physical",
      (off.power ?? 1) / (attacker.weapon.power ?? 1),
      off.damageType,
    )
  );
}

/**
 * Weapon attack: attack (scaled by rows for melee, and by `power` for
 * weapon skills) against defence, typed by the weapon.
 */
export function physicalHit(
  state: BattleState,
  attacker: Unit,
  target: Unit,
  power = 1,
  /** Overrides the weapon's type, e.g. impact for a collision. */
  damageType: DamageType = attacker.weapon.damageType,
  /** How much of the target's defence counts (Armour Pierce: 0.5). */
  defenceShare = 1,
  /** Whether melee rows scale it (a wave fades its own way instead). */
  byRow = true,
  /** What it counts in place of attack (Shield Slam: defence). */
  stat: StatName = "attack",
): Hit {
  return weaponHit(
    state,
    attacker,
    attacker.weapon,
    target,
    power,
    damageType,
    defenceShare,
    byRow,
    stat,
  );
}

/**
 * A hit with `weapon`, the attacker's main one or its off hand's: as
 * physicalHit, times the weapon's power (how it is held). A shield on the
 * target may block it outright.
 */
export function weaponHit(
  state: BattleState,
  attacker: Unit,
  weapon: Weapon,
  target: Unit,
  power = 1,
  damageType: DamageType = weapon.damageType,
  defenceShare = 1,
  byRow = true,
  stat: StatName = "attack",
): Hit {
  const held = heldAt(weapon, attacker, target);
  const type = hitType(held, target, damageType, weapon.damageType);
  if (target.block && nextRandom(state) < target.block) {
    return {
      amount: 0,
      damageType: type,
      multiplier: resistance(target, type),
      blocked: true,
    };
  }
  return mitigate(
    state,
    hitStat(attacker, held, stat) *
      (held.power ?? 1) *
      (byRow
        ? rowFactor(attacker, target, held) *
          spearWallFactor(state, attacker, target)
        : 1) *
      power *
      shotFactor(attacker, held) *
      dealtFactor(attacker),
    defenceMet(target, defenceShare),
    target,
    type,
  );
}

/** Spell damage: power x magic against the target's spirit. */
export function magicalHit(
  state: BattleState,
  caster: Unit,
  target: Unit,
  power: number,
  element: DamageType,
  /** The power is the damage itself: the caster's magic doesn't count. */
  flat = false,
): Hit {
  return mitigate(
    state,
    power * (flat ? 1 : effectiveStat(caster, "magic")) * dealtFactor(caster),
    effectiveStat(target, "spirit"),
    target,
    element,
  );
}

/**
 * Takes HP off a unit and knocks it out at 0. `pierce` goes past shields
 * and Mana Shield (Execute) and isn't shared over a Soul Link, nor is what
 * a link has `linked` here already.
 */
export function applyDamage(
  state: BattleState,
  target: Unit,
  hit: Hit,
  events: BattleEvent[],
  pierce = false,
  linked = false,
): Suffered {
  if (hit.blocked) {
    events.push({ type: "blocked", unitId: target.id });
    return { lost: 0, absorbed: 0, shieldBroken: false, mpSpent: 0 };
  }
  const split =
    pierce || linked
      ? { kept: hit.amount, passed: 0, linker: null }
      : splitDamage(state, target, hit.amount);
  const suffered = sufferDamage(target, split.kept, pierce);
  events.push({
    type: "damage",
    unitId: target.id,
    amount: suffered.lost,
    hp: target.hp,
    damageType: hit.damageType,
    multiplier: hit.multiplier,
    ...(suffered.absorbed ? { absorbed: suffered.absorbed } : {}),
  });
  reportDefences(target, suffered, events);
  knockOutIfDown(state, target, events);
  passDamage(state, target, split, hit, events);
  return suffered;
}

/** What happened to a unit's damage: HP lost, shield used, lifeline saved it. */
interface Suffered {
  lost: number;
  absorbed: number;
  shieldName?: string;
  shieldBroken: boolean;
  /** MP a Mana Shield paid in HP's place. */
  mpSpent: number;
  lifelineName?: string;
}

/** Damage a Mana Shield soaks per MP it spends. */
export const MANA_SHIELD_RATIO = 2;

/**
 * The one place damage meets a unit: a shield absorbs first, then a Mana
 * Shield pays in MP, the rest comes off HP, and a lifeline keeps a lethal
 * blow at 1 HP. Every source (weapons, spells, collisions, poison) goes
 * through here. `pierce` skips the shield and the Mana Shield (Execute).
 */
export function sufferDamage(
  target: Unit,
  amount: number,
  pierce = false,
): Suffered {
  let rest = amount;
  let absorbed = 0;
  let shieldBroken = false;
  const shield = pierce ? undefined : target.statuses.find(isShield);
  if (shield && rest > 0) {
    absorbed = Math.min(shield.amount, rest);
    shield.amount -= absorbed;
    rest -= absorbed;
    if (shield.amount <= 0) {
      target.statuses = target.statuses.filter((s) => s !== shield);
      shieldBroken = true;
    }
  }
  const manaShield = pierce ? undefined : statusOf(target, "manaShield");
  let mpSpent = 0;
  if (manaShield && rest > 0 && target.mp > 0) {
    mpSpent = Math.min(target.mp, Math.ceil(rest / MANA_SHIELD_RATIO));
    const soaked = Math.min(rest, mpSpent * MANA_SHIELD_RATIO);
    target.mp -= mpSpent;
    absorbed += soaked;
    rest -= soaked;
  }
  const lifeline = statusOf(target, "lifeline");
  const saved = lifeline !== undefined && rest >= target.hp && target.hp > 0;
  const lost = saved ? target.hp - 1 : Math.min(target.hp, rest);
  target.hp -= lost;
  return {
    lost,
    absorbed,
    shieldBroken,
    mpSpent,
    ...(shield ? { shieldName: shield.name } : {}),
    ...(saved && lifeline ? { lifelineName: lifeline.name } : {}),
  };
}

/** A status that soaks damage before HP: a shield, or Frost Armour. */
function isShield(status: Status): boolean {
  return status.effect === "shield" || status.effect === "frostArmour";
}

/** Log events for a shield breaking or a lifeline holding. */
export function reportDefences(
  target: Unit,
  suffered: Suffered,
  events: BattleEvent[],
): void {
  if (suffered.mpSpent > 0) {
    events.push({
      type: "mpBurned",
      unitId: target.id,
      amount: suffered.mpSpent,
      mp: target.mp,
    });
  }
  if (suffered.shieldBroken && suffered.shieldName) {
    events.push({
      type: "shieldBroken",
      unitId: target.id,
      name: suffered.shieldName,
    });
  }
  if (suffered.lifelineName) {
    events.push({
      type: "heldOn",
      unitId: target.id,
      name: suffered.lifelineName,
    });
  }
}

/**
 * Whether an expected hit of `amount` would knock `target` out: its shield
 * and Mana Shield soak part of it first, and a lifeline means it can't be finished.
 */
export function wouldKnockOut(target: Unit, amount: number): boolean {
  const shield = target.statuses.find(isShield)?.amount ?? 0;
  const mana = hasStatus(target, "manaShield")
    ? target.mp * MANA_SHIELD_RATIO
    : 0;
  const held = hasStatus(target, "lifeline");
  return !held && amount > 0 && amount - shield - mana >= target.hp;
}

/** At 0 HP: clear the unit's turn, statuses and cast, and report it. */
export function knockOutIfDown(
  state: BattleState,
  target: Unit,
  events: BattleEvent[],
): void {
  if (target.hp > 0) return;
  // A bomb it carries goes off where it fell, after it is reported down.
  const bomb = bombOn(target);
  const cell = cellOf(target);
  target.gauge = 0;
  target.defending = undefined;
  target.statuses = [];
  rearm(target);
  shiftBack(target, events);
  if (target.casting) {
    events.push({
      type: "castFizzled",
      unitId: target.id,
      skillName: target.casting.skillName,
    });
    target.casting = undefined;
  }
  dropReady(state, target.id);
  events.push({ type: "knockedOut", unitId: target.id });
  if (target.summonedBy) {
    vanish(target);
    events.push({ type: "vanished", unitId: target.id });
  }
  if (bomb) explode(state, target, bomb, cell, events);
}
