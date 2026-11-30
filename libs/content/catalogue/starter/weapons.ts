import { POISON, type Weapon } from "@jforge/rules/core";

// The starter weapons: the classes', the summons' and the world's
// enemies'.

/** Normal melee: own column and both neighbours, front-most unit only. */
export const sword: Weapon = {
  id: "sword",
  name: "Sword",
  columns: 1,
  depth: 1,
  damageType: "slash",
  kind: "melee",
};

/** Longer melee: like a sword, but also reaches the unit behind. */
export const spear: Weapon = {
  id: "spear",
  name: "Spear",
  columns: 1,
  depth: 2,
  damageType: "pierce",
  kind: "melee",
};

/** Any column, but cannot shoot past the front-most unit. */
export const bow: Weapon = {
  id: "bow",
  name: "Bow",
  columns: "any",
  depth: 1,
  damageType: "pierce",
  kind: "ranged",
  // Drawing and nocking takes time: a bow's holder acts after most units
  // at first, however fast it is.
  startGauge: -500,
};

/**
 * Any column, but only the front-most unit in it, as a bow: arcane bolts.
 * From the front row, on the enemy's front row within a column, it is
 * swung as a blunt melee weapon instead (`close`).
 */
export const staff: Weapon = {
  id: "staff",
  name: "Staff",
  columns: "any",
  depth: 1,
  damageType: "arcane",
  kind: "ranged",
  close: "blunt",
};

/** Healer: a staff whose bolts are holy. */
export const holyStaff: Weapon = {
  ...staff,
  id: "holy-staff",
  name: "Holy Staff",
  damageType: "holy",
};

/**
 * Two-handed reach like a spear's; each hit slashes, chops or pierces,
 * whichever its target takes most from.
 */
export const halberd: Weapon = {
  id: "halberd",
  name: "Halberd",
  columns: 1,
  depth: 2,
  damageType: "slash",
  kind: "melee",
  bestOf: ["chop", "pierce"],
};

/**
 * Any column, and past the front-most unit to the one behind it; slower
 * to load than a bow.
 */
export const crossbow: Weapon = {
  id: "crossbow",
  name: "Crossbow",
  columns: "any",
  depth: 2,
  damageType: "pierce",
  kind: "ranged",
  startGauge: -700,
};

/** Monk: fists and feet, counting speed beside attack. */
export const fists: Weapon = {
  id: "fists",
  name: "Fists",
  columns: 1,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
  speedShare: 0.5,
  natural: true,
};

/** Natural melee weapons of monsters. */
export const slam: Weapon = {
  id: "slam",
  name: "Slam",
  columns: 1,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
  natural: true,
};

export const fangs: Weapon = {
  id: "fangs",
  name: "Fangs",
  columns: 1,
  depth: 1,
  damageType: "pierce",
  kind: "melee",
  natural: true,
};

/** A bite that leaves venom: poisons whoever it wounds. */
export const venomFangs: Weapon = {
  id: "venom-fangs",
  name: "Venom Fangs",
  columns: 1,
  depth: 1,
  damageType: "pierce",
  kind: "melee",
  onHit: POISON,
  natural: true,
};

/** A weak ranged poke: any column, front-most unit only. */
export const hourglass: Weapon = {
  id: "hourglass",
  name: "Hourglass",
  columns: "any",
  depth: 1,
  damageType: "blunt",
  kind: "ranged",
};

/** Warlock: shadow bolts from a spellbook; any column, front-most only. */
export const grimoire: Weapon = {
  id: "grimoire",
  name: "Grimoire",
  columns: "any",
  depth: 1,
  damageType: "shadow",
  kind: "ranged",
};

/** Imp: small melee claws. */
export const claws: Weapon = {
  id: "claws",
  name: "Claws",
  columns: 1,
  depth: 1,
  damageType: "slash",
  kind: "melee",
  natural: true,
};

/** Rogue: quick melee blades. */
export const daggers: Weapon = {
  id: "daggers",
  name: "Daggers",
  columns: 1,
  depth: 1,
  damageType: "pierce",
  kind: "melee",
};

/** Paladin: a sword that deals holy damage. */
export const blessedBlade: Weapon = {
  id: "blessed-blade",
  name: "Blessed Blade",
  columns: 1,
  depth: 1,
  damageType: "holy",
  kind: "melee",
};

/**
 * Phalanx: a pike, a long spear held in one hand over a shield; it
 * reaches the front-most unit and the one behind it.
 */
export const pike: Weapon = {
  id: "pike",
  name: "Pike",
  columns: 1,
  depth: 2,
  damageType: "pierce",
  kind: "melee",
};

/** Sage: arcane words read from a tome; any column, front-most unit only. */
export const tome: Weapon = {
  id: "tome",
  name: "Tome",
  columns: "any",
  depth: 1,
  damageType: "arcane",
  kind: "ranged",
};

/** Geomancer: hurled stones (blunt); any column, front-most unit only. */
export const rod: Weapon = {
  id: "rod",
  name: "Rod",
  columns: "any",
  depth: 1,
  damageType: "blunt",
  kind: "ranged",
  close: "blunt",
};

/** For obstacles, which never attack. */
export const noWeapon: Weapon = {
  id: "none",
  name: "None",
  columns: 0,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
  natural: true,
};

export const weapons = [
  sword,
  spear,
  bow,
  staff,
  holyStaff,
  halberd,
  crossbow,
  fists,
  slam,
  fangs,
  venomFangs,
  hourglass,
  grimoire,
  claws,
  daggers,
  blessedBlade,
  rod,
  pike,
  tome,
];
