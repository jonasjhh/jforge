// The design format: what content is written in. Stats, damage types,
// traits, weapons, statuses and skills, and the creature a design
// compiles to. Every game builds its own units from these.

export const STAT_NAMES = [
  "maxHp",
  "maxMp",
  "attack",
  "magic",
  "defence",
  "spirit",
  "speed",
] as const;

export type StatName = (typeof STAT_NAMES)[number];
export type Stats = Record<StatName, number>;

/**
 * What a hit is made of; resistances key on this. Independent of delivery
 * (physical uses attack vs defence, magical uses magic vs spirit): a
 * Geomancer's thrown rock is magical delivery with an impact type.
 * One type per hit. See docs/design.md, "Damage types".
 */
const PHYSICAL_TYPES = ["slash", "pierce", "chop", "blunt", "impact"] as const;
const MAGICAL_TYPES = [
  "fire",
  "cold",
  "lightning",
  "acid",
  "poison",
  "holy",
  "shadow",
  "arcane",
] as const;
export const DAMAGE_TYPES = [...PHYSICAL_TYPES, ...MAGICAL_TYPES] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

/**
 * Damage multipliers per type: 2 weak, 1 normal (the default for any type
 * not listed), 0.5 resistant, 0 immune.
 */
export type Resistances = Partial<Record<DamageType, number>>;

/**
 * What a creature is made of. Each trait brings default resistances (see
 * traits.ts); a creature's own `resistances` override them.
 */
export const TRAITS = [
  "beast",
  "reptile",
  "ooze",
  "stone",
  "demon",
  "undead",
  "construct",
  "armoured",
] as const;
export type Trait = (typeof TRAITS)[number];

/**
 * What a combatant attacks with; decides which enemies it can reach.
 * Columns line up across the two grids: column 2 faces enemy column 2.
 */
export interface Weapon {
  id: string;
  name: string;
  /**
   * Enemy columns it reaches: this many on each side of the attacker's own
   * column (1 = its own column and both neighbours), or "any".
   */
  columns: number | "any";
  /**
   * How deep into a column it reaches, counting living units from the
   * front: 1 = only the front-most (cover blocks the rest), 2 = also the
   * one behind it, or "any" to ignore cover.
   */
  depth: number | "any";
  damageType: DamageType;
  /**
   * Melee hits depend on rows (weaker from and into the back); ranged
   * weapons ignore rows.
   */
  kind: "melee" | "ranged";
  /**
   * In the air (the Falcon's talons): rows don't scale its holder's melee
   * hits, from any row into any row, nor melee hits on its holder.
   */
  flying?: boolean;
  /** A status every damaging hit puts on the target, e.g. venom. */
  onHit?: StatusDef;
  /**
   * Its hits' damage, times; absent means 1. Set by how it is held: a
   * one-handed weapon ONE_HANDED_POWER, one in the off hand OFF_HAND_POWER
   * (see compile.ts).
   */
  power?: number;
  /**
   * Other types it can deal (a halberd's chop and pierce beside its
   * slash): each hit of its own type uses whichever of these and
   * `damageType` the target takes most from.
   */
  bestOf?: DamageType[];
  /**
   * A staff's close type: with its holder in the front row and the target
   * in the enemy's front row within a column of it, a hit is melee of
   * this type instead of ranged of `damageType`.
   */
  close?: DamageType;
  /**
   * Speed counted on top of attack for its hits (a Monk's fists: 0.5).
   */
  speedShare?: number;
  /**
   * Part of its holder's body (fangs, claws, fists): it can't be knocked
   * out of the hand, so Disarm leaves it alone.
   */
  natural?: boolean;
  /**
   * The holder's gauge at the start of a battle; absent means 0. Below 0
   * it acts later than its speed alone would make it (a bow: -500).
   */
  startGauge?: number;
}

/**
 * An effect over time a skill can put on a unit: something happens every
 * `interval` of game time, `ticks` times. Game time, not turns, so haste
 * does not stretch it. More kinds (poison, burn) arrive later.
 */
export interface StatusDef {
  id: string;
  name: string;
  /** What each tick does to the unit carrying it. */
  /**
   * heal / damage: HP per tick. stealth: hidden until it ends. shield:
   * absorbs `power x stat` damage before HP. ward: can't be knocked out
   * (a lethal hit leaves 1 HP). taunt: enemies that single out a target
   * must pick it while they can. expose: takes more from every damage type
   * (its `taken` strength, see strengths.ts). intercept: single-target hits from enemies land on
   * the unit that applied it instead, while it stands (see intercepting.ts).
   * weaken: every hit it deals is weaker (its `dealt` strength). Only
   * heal, damage and bomb do anything on a tick (`TICKS` in the battle
   * engine's status.ts); the rest just last until they end. bomb: when it ends, or the unit falls
   * first, it explodes for its amount on the unit and its neighbours on
   * its side (see bomb.ts). coat: its weapon hits poison (see coat.ts).
   * arcaneEdge: its weapon hits deal arcane damage besides (arcaneEdge.ts).
   * trueFlight: with a ranged weapon, its attacks and strikes ignore cover
   * and hit harder (its `shots` strength). Only on a unit holding one.
   * smoke: enemies can't single it out, as with stealth, but it gives no
   * ambush and acting doesn't end it. flameShield: its `defence`
   * strength, and each melee attack that hits the unit burns the attacker
   * for its amount of fire damage, once per attack (see flameShield.ts).
   * frostArmour: absorbs its amount of damage before HP, as a shield, with
   * its `defence` strength, and chills each melee attacker that hits the
   * unit; when the shield is spent the whole armour shatters (see
   * flameShield.ts).
   * manaShield: damage left after any shield comes off MP instead of HP,
   * MANA_SHIELD_RATIO damage per MP, the rest off HP once MP runs out
   * (see damage.ts).
   * spearWall: while the unit stands, enemies in the front row of its
   * three columns deal it and its row x0.75 melee damage, and an enemy
   * that steps or charges into or within those columns' front and middle
   * rows takes a free spear hit from it (see spearWall.ts).
   * closeRanks: while the unit stands, half of each melee hit on an ally
   * next to it, after the ally's defence, lands on the unit instead (see
   * closeRanks.ts). soulLink: while the caster stands, it takes part of all
   * damage on the unit instead (see soulLink.ts).
   * rally: its `healed` strength: healing it receives, times.
   * setSpears: while the unit stands, an enemy that hits a unit in its
   * row in melee, from its column or either neighbour, takes a spear
   * thrust back from it at SET_SPEARS_HIT, once per attack (see
   * setSpears.ts).
   * parry: the first melee weapon hit on the unit (a plain attack, or a
   * single-target strike that isn't thrown) is parried: it takes none of
   * it, the status ends, and it strikes back at PARRY_RIPOSTE (see
   * parry.ts). mirrorImage: the next single-target hit an enemy lands on
   * the unit strikes an illusion instead (see mirrorImage.ts). disarm: the unit's main-hand weapon is knocked away and it
   * fights with bare hands until the status ends (see disarm.ts).
   */
  effect:
    | "heal"
    | "damage"
    | "stealth"
    | "shield"
    | "lifeline"
    | "taunt"
    | "expose"
    | "silence"
    | "intercept"
    | "weaken"
    | "bomb"
    | "coat"
    | "arcaneEdge"
    | "trueFlight"
    | "smoke"
    | "bless"
    | "stoneSkin"
    | "petrify"
    | "flameShield"
    | "frostArmour"
    | "manaShield"
    | "spearWall"
    | "closeRanks"
    | "soulLink"
    | "rally"
    | "setSpears"
    | "parry"
    | "mirrorImage"
    | "disarm";
  /** Harmful statuses (poison) are removed by Cure; helpful ones (Regen) are not. */
  harmful: boolean;
  /** For damage ticks: the type resistances apply to. */
  damageType?: DamageType;
  /** Which of the applier's stats scales it. */
  stat: "attack" | "magic";
  /**
   * Per tick: power x the applier's `stat`, plus `maxHpShare` of the
   * target's max HP, worked out when applied.
   */
  power: number;
  /** Share of the target's max HP added to each tick (Garrote: 0.012). */
  maxHpShare?: number;
  interval: number;
  ticks: number;
  /**
   * Share of its first amount each later tick gains every time the unit
   * carrying it attacks, uses a skill or moves; defending and waiting
   * don't count (Bleeding: 0.5, see bleed.ts).
   */
  worsens?: number;
  /**
   * Strengths (see strengths.ts): damage dealt, damage taken, defence or
   * ambush, times. Read only for the kinds STRENGTH_DEFAULTS lists, and
   * its default when left out.
   */
  dealt?: number;
  taken?: number;
  defence?: number;
  ambush?: number;
  speed?: number;
  healed?: number;
  shots?: number;
}

/** What a skill does to each unit it hits. More effect types arrive later. */
/**
 * What a strike leaves on a target that survives it: "pin" slows it (see
 * pin.ts), "ignite" sets it burning (ignite.ts), "bleed" leaves it
 * bleeding (bleed.ts), "sunder" lowers its defence (sunder.ts),
 * "garrote" leaves a long bleed by its max HP and silences (garrote.ts),
 * "chill" slows it a little (chill.ts), "disarm" knocks its main-hand
 * weapon away for a while (disarm.ts; not a natural weapon).
 */
export type StrikeMark =
  "pin" | "ignite" | "bleed" | "sunder" | "garrote" | "chill" | "disarm";

export type SkillEffect =
  | {
      type: "status";
      status: StatusDef;
      /**
       * Share of a full gauge each target loses, unless casting
       * (Dragon Roar: 0.15, see stagger.ts).
       */
      stagger?: number;
      /**
       * Share of a full gauge each target gains, unless casting or already
       * ready (Rally: 0.2, see rally.ts).
       */
      hasten?: number;
    }
  /**
   * Lays a lasting effect on the ground of the aimed row (area "row", any
   * cell of the other side, empty or not; Firewall). At each tick everyone
   * standing there takes `ground`'s damage, worked out from the caster's
   * stat when laid: units that walk in burn too, units that step out stop
   * burning, and boulders and hidden units burn alike. One per caster and
   * skill: a new cast puts out the old one. It burns on after its caster
   * falls (see ground.ts). Only damage grounds for now.
   */
  | { type: "ground"; ground: StatusDef }
  /** Removes every harmful status and modifier from the target. */
  | { type: "cleanse" }
  /** Moves the caster to the aimed empty cell on its own side. */
  | { type: "teleport" }
  /** A timed stat modifier, e.g. Haste (speed x1.5) or Slow (x0.5). */
  | {
      type: "modify";
      modifier: {
        name: string;
        stat: StatName;
        op: "add" | "mul";
        value: number;
        /**
         * Taken off the stat after everything else, which may leave it
         * below 0 (Brittle Armour: 10 defence).
         */
        less?: number;
        /** Game time it lasts. */
        duration: number;
        harmful: boolean;
      };
    }
  /**
   * Sets the target's turn gauge to `to` (a share of full): 1 means it acts
   * right away. Not on a unit that is already ready or casting.
   */
  | { type: "gauge"; to: number }
  /**
   * A weapon attack: uses the attacker's weapon (reach, rows, damage type)
   * at `power` times normal. `push` moves the target that many rows back
   * (negative pulls it forward). If the way is blocked by a unit (knocked
   * out or not) or the edge of the grid, it doesn't move and takes a
   * collision instead: x1.5 damage. The skill's `ignoreCover` lets it
   * reach units behind others in their column (the weapon's column limit
   * still holds).
   * `advance` first runs the attacker to the front row of its column (the
   * way there must be clear, and it must not be there already), and it
   * strikes from there (see charge.ts). `leaves` names what a target
   * that survives the hit is left with (StrikeMark).
   */
  | {
      type: "strike";
      power: number;
      push?: number;
      advance?: boolean;
      leaves?: StrikeMark;
      /** Share of the target's defence ignored (Armour Pierce: 0.5). */
      armourPierce?: number;
      /**
       * Power multiplier on a target below `finishBelow` of its max HP
       * (Coup de Grâce: 2.5, see finisher.ts).
       */
      finisher?: number;
      /** The finisher's HP share threshold (default FINISH_BELOW, 0.3). */
      finishBelow?: number;
      /**
       * Share of a full gauge a surviving target loses, unless casting
       * (Staggering Thrust: 0.25, see stagger.ts).
       */
      stagger?: number;
      /**
       * Weakens a target that survives the hit: it deals this much, times,
       * for a while (Weakening Strike: 0.75, see weaken.ts).
       */
      weaken?: number;
      /**
       * Share of the damage dealt that heals the caster's most-hurt ally
       * (Judgment: 0.5, see judgment.ts).
       */
      mend?: number;
      /** Deals this type instead of the weapon's (Shadow Edge: shadow). */
      element?: DamageType;
      /** Share of the damage dealt that heals the striker (Shadow Edge). */
      drain?: number;
      /**
       * Share of the power that is magic against spirit; the rest is
       * attack against defence (Umbral Sweep: 0.5, see strikeHit.ts).
       */
      magicShare?: number;
      /**
       * Grows with the target's missing HP: power x (1 + wounded x the
       * share of its max HP it has lost) (Umbral Sweep: 1.5).
       */
      wounded?: number;
      /**
       * Jumps to the enemy with the least HP among the eight cells around
       * the target, at this share of the power (Arc Slash: 0.5, see
       * chain.ts).
       */
      chain?: number;
      /**
       * First blinks the striker to its own front-row cell in the target's
       * column, which must be empty, and strikes from there past cover
       * (Blink Strike, see blink.ts).
       */
      blink?: boolean;
      /**
       * Thrown: reaches as a bow does (any column, the front-most unit in
       * each) whatever the weapon, and melee rows don't scale it (Throwing
       * Knife, see thrown.ts).
       */
      thrown?: boolean;
      /**
       * MP taken from a target that survives the hit, as much as it has,
       * and given to the striker up to its max MP (Lancet: 5).
       */
      stealMp?: number;
      /**
       * A melee strike at full damage from the middle row, where a weapon
       * would deal x0.75 (Thrust, see strikeHit.ts).
       */
      fullFromMiddle?: boolean;
      /** Counts the striker's defence instead of its attack (Shield Slam). */
      byDefence?: boolean;
      /**
       * Share of a full gauge a surviving target loses per point of the
       * striker's defence, up to DEFENCE_STAGGER_MAX (Shield Slam: 0.01,
       * see stagger.ts).
       */
      staggerPerDefence?: number;
      /**
       * An execution: aimed only at a foe below this share of its max HP,
       * never a boss or one turned to stone, it deals all the HP the foe
       * has left, past shields and Mana Shield; a lifeline still holds and
       * immunity to its type still stops it (Execute: 0.2, see execute.ts).
       */
      execute?: number;
      /** Strikes this many times in a row (Dual Strike: 2). */
      hits?: number;
      /**
       * Ends the target's Garrote, dealing all its ticks left at once at
       * this many times (Bleed Out: 1.5, see garrote.ts).
       */
      bleedOut?: number;
    }
  | {
      type: "heal";
      /**
       * HP restored = power x the caster's magic, or with `of: "maxHp"`
       * power x the target's max HP (Second Wind: 0.25 is a quarter).
       */
      power: number;
      of?: "maxHp";
    }
  | {
      type: "damage";
      kind: "magical";
      element: DamageType;
      /** Damage = power x magic x K / (K + target's spirit), +-10%. */
      power: number;
      /**
       * The power is the damage itself, whoever uses it: the user's magic
       * doesn't count (an item, the Fire Flask). Not with `chain`.
       */
      flat?: boolean;
      /** Share of the damage dealt that heals the caster, e.g. 0.5. */
      drain?: number;
      /** MP the target loses on a hit, as much as it has (Mana Burn). */
      burnMp?: number;
      /**
       * Power multiplier against a target that is empowered: casting, or
       * with a helpful status or modifier (Rebuke: 1.6).
       */
      vsEmpowered?: number;
      /**
       * Total power shared evenly by everyone hit; each gets that share,
       * at most `power` (Arcane Wave: 2 shared, at most 1.5 each).
       */
      split?: number;
      /** Slows a target that survives the hit a little (see chill.ts). */
      chill?: boolean;
      /**
       * Jumps from the target to the enemy with the least HP among the
       * eight cells around it, at this share of the power, then on from
       * there, never to one already hit (Chain Lightning: 0.6, see
       * chain.ts).
       */
      chain?: number;
      /** How many times a chain jumps (default 1; Chain Lightning: 2). */
      jumps?: number;
      /**
       * Share of a full gauge each surviving target loses, unless casting
       * (Thunderclap: 0.25, see stagger.ts).
       */
      stagger?: number;
      /**
       * Each cast gives the caster a charge, up to `max`; each charge held
       * adds `bonus` to the power and `cost` to the MP price, and any other
       * action ends them (Arcane Blast: 0.25, 4, 1; see arcaneCharge.ts).
       */
      charge?: { bonus: number; max: number; cost: number };
      /**
       * Power multiplier on everyone hit outside the aimed cell, so the
       * centre takes the full blow (Meteor: 0.6).
       */
      edge?: number;
      /**
       * Ends every harmful effect on the target and counts the power once
       * for each, up to this much in all; not aimed at a target with none
       * (Unravel: 2.5).
       */
      unravel?: number;
    }
  /**
   * Puts `creature` in the aimed cell on the caster's own side, controlled
   * like the caster. One per caster: summoning again replaces the old one.
   * A summon vanishes (leaving no body) when knocked out.
   */
  | {
      type: "summon";
      creature: Creature;
      /** How many of this creature one caster may have; default 1. */
      limit?: number;
      /**
       * How many creatures of any kind one caster may have in all (the
       * Summoner: 3), in place of a limit for this one; the oldest goes.
       */
      total?: number;
      /** It always taunts: enemies that can single it out must (Treant). */
      taunts?: boolean;
      /** May be placed on either side (boulders), not just the caster's. */
      anySide?: boolean;
      /**
       * Its attack is this much of the magic the caster has when it summons
       * it, instead of the creature's own (the Magic Blade: 2).
       */
      attackPerMagic?: number;
      /** Its magic likewise (the Dryad: 0.6). */
      magicPerMagic?: number;
      /**
       * The enemy type char made `creature` from; char compiles it again
       * from it, melee only reads `creature`.
       */
      source?: { archetypeId: string };
    }
  /**
   * The armour the target wears gives `factor` times its defence for a
   * while, at least `least` more. Only on a target wearing armour (its
   * `armour`; Reinforce Armour).
   */
  | {
      type: "reinforce";
      name: string;
      factor: number;
      least: number;
      duration: number;
    }
  /**
   * What serves the caster's side on the aimed unit, helpful effects on an
   * ally and harmful ones on an enemy, lasts `share` of its time left
   * longer, each effect once (see prolong.ts).
   */
  | { type: "prolong"; share: number }
  /**
   * Destroys one of the caster's obstacles (a boulder); every unit in the
   * plus around its cell takes magic damage, friend or foe.
   */
  | { type: "shatter"; power: number; element: DamageType }
  /** Moves the target `rows` back on its own side; blocked means no move. */
  | { type: "heave"; rows: number }
  /**
   * Brings a knocked-out ally back with power x the caster's magic in HP,
   * or with `of: "maxHp"` power x its own max HP (Phoenix Feather).
   * Its gauge starts empty. Not for summons (they vanish) or obstacles.
   */
  | { type: "revive"; power: number; of?: "maxHp" }
  /**
   * Pulls the aimed ally back: in its column the caster takes the middle
   * row and the ally the back row; the ally's gauge halves and the caster
   * braces (see rescue.ts).
   */
  | { type: "rescue" }
  /**
   * Gives the target back the HP it lost since its last turn ended (its
   * `rewindHp`). Not on a unit that has lost none since then.
   */
  | { type: "rewind" }
  /**
   * The caster gives up one of its own summons (the Imp), on the aimed
   * cell: the summon vanishes, the caster heals by the HP it had left and
   * gains `modifier` (Sacrifice's magic boost).
   */
  | {
      type: "sacrifice";
      modifier: Extract<SkillEffect, { type: "modify" }>["modifier"];
    }
  /**
   * The caster regains `amount` MP, never above its max (Mana Tap, paid
   * for with HP). Not while its MP is full.
   */
  | { type: "restoreMp"; amount: number }
  /**
   * The caster takes a beast's form (Bear Form) until it uses the skill
   * again, for free, or is knocked out: `weapon` replaces its own and its
   * base max HP, attack and defence are multiplied, healing it by the max
   * HP gained. In a form it uses no other skill. Going back gives up that
   * max HP and as much HP, never below 1 (see shapeshift.ts).
   */
  | {
      type: "shapeshift";
      form: {
        name: string;
        weapon: Weapon;
        maxHp: number;
        attack: number;
        defence: number;
      };
    };

/**
 * Which cells a skill hits around the aimed cell. The two grids form one
 * battlefield 5 wide and 6 deep, front rows touching, so an area can spill
 * across the front line onto the other side. "row" is the aimed cell's whole
 * row on its own side. "reach" ignores the aimed cell's surroundings: it
 * covers every enemy the caster's weapon can reach. "wave" is aimed at the
 * caster: its column and both neighbours, from the row in front of it to
 * the enemy back row, friend or foe, each row WAVE_FADE of the one before
 * (see wave.ts). "column" is the aimed cell's whole column on its own
 * side, front to back. "near" is the aimed cell and the cells next to it
 * (one across or along), on its own side only.
 */
export type SkillArea =
  | "single"
  | "plus"
  | "square"
  | "line"
  | "row"
  | "column"
  | "reach"
  | "wave"
  | "near";

/** A skill is plain data, so char can design new ones later. */
export interface Skill {
  id: string;
  name: string;
  /**
   * A spell is worked by magic or the voice, and silence blocks it; a
   * skill is worked by body, weapon or tools, and silence doesn't (see
   * isSpell). Every content skill states it; left out, it is a skill.
   */
  category?: "skill" | "spell";
  description: string;
  mpCost: number;
  /**
   * Where it may be aimed, relative to the caster: a living ally or enemy,
   * or "any" cell on either side (occupied or empty).
   */
  target: "ally" | "enemy" | "any" | "self";
  area: SkillArea;
  effect: SkillEffect;
  /**
   * Game time between choosing the skill and its impact. While casting the
   * unit cannot act; if it is knocked out the skill fizzles. Absent means
   * instant.
   */
  castTime?: number;
  /** True if the caster may not target itself (e.g. Quicken). */
  notSelf?: boolean;
  /**
   * True if it may only be aimed at a unit next to the caster: one cell
   * across or along, on the same side (e.g. Intercept).
   */
  adjacent?: boolean;
  /**
   * True if it can't be used from the front row, where the caster is
   * locked in hand-to-hand combat (e.g. Aimed Shot).
   */
  notFromFront?: boolean;
  /** HP paid to use it. Refused unless the caster has more HP than this. */
  hpCost?: number;
  /** Costs only half a turn, like Move: the gauge drops to half. */
  halfTurn?: boolean;
  /**
   * May single out covered enemies. Without it a single-target skill aimed
   * at an enemy needs an exposed one (the front-most in its column), as a
   * bow does; a strike also reaches past cover (Aimed Shot, Volley).
   */
  ignoreCover?: boolean;
  /** May only be aimed at the enemy front row (Thunderclap). */
  frontRow?: boolean;
}

/**
 * A creature as designed and compiled: what a game builds its units from,
 * and what a summon puts in. Each game adds its own rules to it.
 */
export interface Creature {
  id: string;
  name: string;
  stats: Stats;
  weapon: Weapon;
  /** A second weapon in the off hand: it hits after `weapon` on each attack. */
  offHand?: Weapon;
  /** A shield's chance to block a physical hit outright. */
  block?: number;
  /** Defence the armour it wears adds to its stats; absent with none on. */
  armour?: number;
  skills?: Skill[];
  /** Default resistances come from traits; `resistances` overrides them. */
  traits?: Trait[];
  resistances?: Resistances;
  /** Row it prefers when placed automatically: 0 front, 1 middle, 2 back. */
  preferredRow?: number;
  /**
   * An obstacle (a boulder): takes up its cell, gives cover and can be
   * attacked, but never acts.
   */
  obstacle?: boolean;
  /**
   * Whose icon it wears, as the id of a built-in type ("fighter", "slime").
   * For combatants designed elsewhere; built-in ones use their own id.
   */
  portrait?: string;
}

/**
 * A one-handed weapon's damage, times a two-hander's: a two-hander deals
 * 1.75 of a one-hander.
 */
export const ONE_HANDED_POWER = 1 / 1.75;
/** A weapon in the off hand: 0.75 of what it deals in the main hand. */
export const OFF_HAND_POWER = ONE_HANDED_POWER * 0.75;

/** Below this share of max HP a target counts as badly hurt (a finisher's default). */
export const FINISH_BELOW = 0.3;

/** The most of a gauge a stagger by defence knocks off (Shield Slam). */
export const DEFENCE_STAGGER_MAX = 0.5;

/** Melee damage the front row facing a Spear Wall deals to its row, times. */
export const SPEAR_WALL_TAKEN = 0.75;
/** Power of a Spear Wall's free hit on a foe moving into its reach. */
export const SPEAR_WALL_HIT = 0.8;

/** Set Spears' thrust back at a melee attacker, times a weapon hit. */
export const SET_SPEARS_HIT = 0.5;
/** A Parry's riposte at the attacker it parried, times a weapon hit. */
export const PARRY_RIPOSTE = 1;
/** Share of a melee hit on an ally next to it that Close Ranks takes. */
export const CLOSE_RANKS_SHARE = 0.5;

/** Share of the damage on a soul-linked ally its caster takes instead. */
export const SOUL_LINK_SHARE = 0.4;

/** A wave's damage on each row after its first, times the row before. */
export const WAVE_FADE = 0.75;
