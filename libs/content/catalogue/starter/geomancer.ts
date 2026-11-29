import { type Creature, type Skill } from "@jforge/rules/core";
import { rod, noWeapon } from "./weapons";

// The Geomancer: its skills, then the class as a creature, and what it summons.

/**
 * Raised by the Geomancer: takes up a cell, gives cover, can be attacked,
 * never acts. Vanishes (no rubble) when destroyed.
 */
export const boulder: Creature = {
  id: "boulder",
  name: "Boulder",
  stats: {
    maxHp: 40,
    maxMp: 0,
    attack: 0,
    magic: 0,
    defence: 60,
    spirit: 60,
    speed: 0,
  },
  weapon: noWeapon,
  traits: ["stone"],
  obstacle: true,
};

/** Geomancer: a boulder in any empty cell, on either side. Two at most. */
export const raiseBoulder: Skill = {
  id: "raise-boulder",
  name: "Raise Boulder",
  category: "spell",
  description:
    "Raises a boulder in an empty cell on either side: it blocks the cell and gives cover. Two at most; a third replaces the oldest.",
  mpCost: 6,
  target: "any",
  area: "single",
  effect: { type: "summon", creature: boulder, limit: 2, anySide: true },
};

/** Geomancer: blows up one of its boulders; everyone around it is hit. */
export const shatter: Skill = {
  id: "shatter",
  name: "Shatter",
  category: "spell",
  description:
    "Destroys one of your boulders: impact damage to every unit around it, friend or foe.",
  mpCost: 8,
  target: "any",
  area: "plus",
  effect: { type: "shatter", power: 1.2, element: "impact" },
};

/** Geomancer: an ally's defence x1.5, and nothing can push it, for a while. */
export const stoneSkin: Skill = {
  id: "stoneSkin",
  name: "Stone Skin",
  category: "spell",
  description:
    "An ally's skin turns to stone: defence x1.5 and it can't be pushed or pulled, for a while.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "stoneSkin",
      name: "Stone Skin",
      effect: "stoneSkin",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Geomancer: turns an enemy to stone, frozen but hard to hurt. */
export const petrifySkill: Skill = {
  id: "petrify",
  name: "Petrify",
  category: "spell",
  description:
    "Turn an enemy to stone for a while: it can't act and breaks off any spell, but takes x0.5 damage.",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "petrified",
      name: "Petrified",
      effect: "petrify",
      harmful: true,
      stat: "magic",
      power: 0,
      interval: 60,
      ticks: 1,
    },
  },
};

/** Geomancer: heaves any unit (or boulder) one row back. */
export const upheaval: Skill = {
  id: "upheaval",
  name: "Upheaval",
  category: "spell",
  description:
    "The ground heaves one unit (ally, enemy or boulder) one row back. Nothing happens if the way is blocked.",
  mpCost: 6,
  target: "any",
  area: "single",
  effect: { type: "heave", rows: 1 },
};

/**
 * Geomancer: a rock from the sky, a 3x3 blast that lands after a delay.
 * The aimed cell takes the full blow, the rest of the zone less; everyone
 * in it at impact is hit, so allies can step out while it falls.
 */
export const meteor: Skill = {
  id: "meteor",
  name: "Meteor",
  category: "spell",
  description:
    "After a delay, crushes a 3x3 area: x2.0 on the aimed cell, x1.2 around it. Clear the zone in time.",
  mpCost: 20,
  target: "any",
  area: "square",
  effect: {
    type: "damage",
    kind: "magical",
    element: "impact",
    power: 2,
    edge: 0.6,
  },
  castTime: 60,
};

/**
 * Shapes the battlefield: raises boulders for cover and blocking, shatters
 * them on crowds, and heaves units (or boulders) back a row.
 */
export const geomancer: Creature = {
  id: "geomancer",
  name: "Geomancer",
  stats: {
    maxHp: 95,
    maxMp: 34,
    attack: 10,
    magic: 17,
    defence: 12,
    spirit: 14,
    speed: 10,
  },
  weapon: rod,
  skills: [raiseBoulder, shatter, upheaval, stoneSkin, petrifySkill, meteor],
  preferredRow: 1,
};
