import type { Archetype, Skill } from "@jforge/rules/core";
import { claws, staff } from "./starter";

// The Druid, a third-level class from the Hunter and the Healer: a
// middle-row keeper of one ally at a time. Rejuvenation mends slowly,
// Thorns punishes whoever strikes the ally, Barkskin hardens it, and Bear
// Form turns the Druid itself into a front-line brawler.

/** Druid: a long, slow heal on one ally. */
export const rejuvenation: Skill = {
  id: "rejuvenation",
  name: "Rejuvenation",
  category: "spell",
  description:
    "Heals one ally slowly over a long while: less at a time than Regen, more in all.",
  mpCost: 7,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "rejuvenation",
      name: "Rejuvenation",
      effect: "heal",
      harmful: false,
      stat: "magic",
      power: 0.3,
      interval: 50,
      ticks: 8,
    },
  },
};

/** Druid: melee attackers of one ally take pierce damage. */
export const thorns: Skill = {
  id: "thorns",
  name: "Thorns",
  category: "spell",
  description:
    "Grows thorns on one ally for a long while: every melee attacker that hits it takes pierce damage.",
  mpCost: 7,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "thorns",
      name: "Thorns",
      effect: "flameShield",
      harmful: false,
      damageType: "pierce",
      stat: "magic",
      power: 0.5,
      interval: 300,
      ticks: 1,
      defence: 1,
    },
  },
};

/** Druid: one ally's defence x1.3, rooted, for a long while. */
export const barkskin: Skill = {
  id: "barkskin",
  name: "Barkskin",
  category: "spell",
  description:
    "Hardens one ally's skin to bark for a long while: defence x1.3, and it can't be pushed or pulled.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "barkskin",
      name: "Barkskin",
      effect: "stoneSkin",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 300,
      ticks: 1,
      defence: 1.3,
    },
  },
};

/** Druid: becomes a Bear until it changes back, in half a turn. */
export const bearForm: Skill = {
  id: "bear-form",
  name: "Bear Form",
  category: "spell",
  description:
    "Becomes a Bear until you use this again, for free: claws instead of your staff, max HP x1.5, attack x1.6 and defence x1.5, but no other skills. Takes half a turn.",
  mpCost: 8,
  target: "self",
  area: "single",
  halfTurn: true,
  effect: {
    type: "shapeshift",
    form: {
      name: "Bear Form",
      weapon: { ...claws, id: "bear-claws", name: "Bear Claws" },
      maxHp: 1.5,
      attack: 1.6,
      defence: 1.5,
    },
  },
};

/** The Druid's skills. */
export const DRUID_SKILLS = [rejuvenation, thorns, barkskin, bearForm];

/**
 * The Druid: a sturdy caster for the middle row, where its single-target
 * spells reach the front and the back.
 */
export function druid(): Archetype {
  return {
    id: "class-druid",
    name: "Druid",
    kind: "class",
    portrait: "druid",
    baseStats: {
      maxHp: 100,
      maxMp: 34,
      attack: 10,
      magic: 15,
      defence: 10,
      spirit: 12,
      speed: 11,
    },
    weapon: {
      ...structuredClone(staff),
      id: "class-druid-weapon",
      name: "Oak Staff",
    },
    proficiencies: ["staff", "dagger", "leather"],
    skills: DRUID_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { poison: 0.5 },
    preferredRow: 1,
    comesFrom: ["class-healer", "class-warrior"],
  };
}
