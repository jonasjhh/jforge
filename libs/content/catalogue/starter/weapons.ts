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

/** Any column, but only the front-most unit in it, as a bow. */
export const staff: Weapon = {
  id: "staff",
  name: "Staff",
  columns: "any",
  depth: 1,
  damageType: "blunt",
  kind: "ranged",
};

/** Natural melee weapons of monsters. */
export const slam: Weapon = {
  id: "slam",
  name: "Slam",
  columns: 1,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
};

export const fangs: Weapon = {
  id: "fangs",
  name: "Fangs",
  columns: 1,
  depth: 1,
  damageType: "pierce",
  kind: "melee",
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

/** Knight: a lance; like a sword, but it pierces. */
export const lance: Weapon = {
  id: "lance",
  name: "Lance",
  columns: 1,
  depth: 1,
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
};

/** For obstacles, which never attack. */
export const noWeapon: Weapon = {
  id: "none",
  name: "None",
  columns: 0,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
};

export const weapons = [
  sword,
  spear,
  bow,
  staff,
  slam,
  fangs,
  venomFangs,
  hourglass,
  grimoire,
  claws,
  daggers,
  blessedBlade,
  rod,
  lance,
  tome,
];
