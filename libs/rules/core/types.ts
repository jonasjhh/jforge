import type {
  Resistances,
  Skill,
  StatName,
  Stats,
  Trait,
  Weapon,
} from "./format";

// The shapes of jforge's content: classes, enemy types, summons, skills, gear and
// characters, written as code in @jforge/content and read by the games and
// char's codex. Plain data, so a run can save the library it was dealt.
// Skills and weapons are in the design format (format.ts), which every
// game's battle reads.

export const GEAR_SLOTS = ["weapon", "offHand", "armour", "accessory"] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

/**
 * What sort of weapon, off-hand piece or armour a piece is. A class names
 * the categories it can use; accessories have none, so anyone wears them.
 */
export const GEAR_CATEGORIES = {
  weapon: [
    "sword",
    "axe",
    "mace",
    "dagger",
    "wand",
    "greatsword",
    "greataxe",
    "maul",
    "spear",
    "halberd",
    "bow",
    "crossbow",
    "staff",
  ],
  offHand: ["shield", "focus"],
  armour: ["heavy", "light", "robe"],
  accessory: [],
} as const satisfies Record<GearSlot, readonly string[]>;
export type GearCategory = (typeof GEAR_CATEGORIES)[GearSlot][number];
/** How each category is called. */
export const GEAR_CATEGORY_NAMES: Record<GearCategory, string> = {
  sword: "Sword",
  axe: "Axe",
  mace: "Mace",
  dagger: "Dagger",
  wand: "Wand",
  greatsword: "Greatsword",
  greataxe: "Greataxe",
  maul: "Maul",
  spear: "Spear",
  halberd: "Halberd",
  bow: "Bow",
  crossbow: "Crossbow",
  staff: "Staff",
  shield: "Shield",
  focus: "Focus",
  heavy: "Heavy armour",
  light: "Light armour",
  robe: "Robe",
};
export const ALL_GEAR_CATEGORIES: GearCategory[] = [
  ...GEAR_CATEGORIES.weapon,
  ...GEAR_CATEGORIES.offHand,
  ...GEAR_CATEGORIES.armour,
];
/** The weapons that take both hands; every other weapon takes one. */
export const TWO_HANDED: GearCategory[] = [
  "greatsword",
  "greataxe",
  "maul",
  "spear",
  "halberd",
  "bow",
  "crossbow",
  "staff",
];
/** The melee weapons (the Berserker's and the Eldritch Knight's choice). */
export const MELEE_WEAPONS: GearCategory[] = [
  "sword",
  "axe",
  "mace",
  "dagger",
  "greatsword",
  "greataxe",
  "maul",
  "spear",
  "halberd",
];

/**
 * What a class can do with its hands. dualWield: a one-handed weapon in
 * the off hand too, which hits after the main hand. strong: a two-handed
 * weapon in one hand, hitting as a one-hander, so the other hand is free
 * (the Phalanx: a spear and a shield).
 */
export const PASSIVES = ["dualWield", "strong"] as const;
export type Passive = (typeof PASSIVES)[number];
/** How each passive is called. */
export const PASSIVE_NAMES: Record<Passive, string> = {
  dualWield: "Dual Wield",
  strong: "Strong",
};

/** One change a piece of gear makes to a stat: +5 attack, or x1.1 speed. */
export interface StatBonus {
  stat: StatName;
  op: "add" | "mul";
  value: number;
}

/** A piece of equipment. Worn in its slot, it changes the wearer's stats. */
export interface Gear {
  id: string;
  name: string;
  slot: GearSlot;
  /** Its category, one of its slot's; without one anyone can wear it. */
  category?: GearCategory;
  bonuses: StatBonus[];
  /** A weapon: how the wearer attacks while holding it. */
  weapon?: Weapon;
  /** A shield: the chance it blocks a physical hit outright (0.4: 40%). */
  block?: number;
}

/**
 * A class (for party members), an enemy type (for the other side) or a
 * summon (a creature a skill puts in, on its caster's side unless the
 * skill says otherwise): the template characters and creatures are made
 * from. How it grows with levels is up to the game that uses it.
 */
export interface Archetype {
  id: string;
  name: string;
  kind: "class" | "enemy" | "summon";
  /** The built-in melee type whose icon it wears. */
  portrait: string;
  /** Its stats at level 1. */
  baseStats: Stats;
  /**
   * What it attacks with when no weapon is equipped: its own weapon, held
   * as its whole kit, so at full damage and with nothing in the off hand.
   */
  weapon: Weapon;
  /**
   * A second weapon of its own (a Monk's other fist): with nothing in its
   * main hand it then hits with both, its weapon as a one-hander and this
   * as an off hand.
   */
  offHand?: Weapon;
  /** The ids of the skills it has. */
  skills: string[];
  traits: Trait[];
  /** Damage taken per type on top of its traits' (0 immune, 2 double). */
  resistances?: Resistances;
  /** Row it prefers when placed automatically: 0 front, 1 middle, 2 back. */
  preferredRow: number;
  /**
   * The gear categories its characters can use; without the list they
   * can use any. Gear with no category fits everyone either way.
   */
  proficiencies?: GearCategory[];
  /** What its characters can do with their hands (classes only). */
  passives?: Passive[];
  /** Takes up a cell and never acts, like a boulder (for summons). */
  obstacle?: boolean;
  /**
   * Classes only: the classes it can be reached from, any one of them.
   * Without it, or empty, it is a base class. See classGraph.ts.
   */
  comesFrom?: string[];
}

/** One character or enemy: an archetype wearing gear. */
export interface Character {
  id: string;
  name: string;
  archetypeId: string;
  /** Gear ids by slot. */
  gear: Partial<Record<GearSlot, string>>;
}

/**
 * The library format's version. Raise it when a change makes saved
 * libraries stale; each game's saves carry their own version too.
 */
export const LIBRARY_VERSION = 4;

/** A set of content: the catalogue, or what one game uses of it. */
export interface Library {
  version: typeof LIBRARY_VERSION;
  skills: Skill[];
  gear: Gear[];
  archetypes: Archetype[];
  characters: Character[];
}
