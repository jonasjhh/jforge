import type { Archetype, Creature, Skill } from "@jforge/rules/core";
import { summonFromStarter } from "./classes";
import { staff, sword } from "./starter";

// The Necromancer, a third-level class from the Summoner and the
// Enchanter: a slow back-row caster of shadow. Its Skeleton holds the
// front, Wither rots one foe wherever it stands, and Soul Harvest feeds
// the Necromancer on what it hurts.

/** The Necromancer's Skeleton: slow and sturdy, to hold the front. */
export const skeleton: Creature = {
  id: "skeleton",
  name: "Skeleton",
  stats: {
    maxHp: 60,
    maxMp: 0,
    attack: 14,
    magic: 0,
    defence: 12,
    spirit: 4,
    speed: 8,
  },
  weapon: sword,
  skills: [],
  traits: ["undead"],
  preferredRow: 0,
};

/** Necromancer: raises its Skeleton into an empty cell. */
export const raiseSkeleton: Skill = {
  id: "raise-skeleton",
  name: "Raise Skeleton",
  category: "spell",
  description:
    "Raises a Skeleton you control into an empty cell on your side: slow, but sturdy enough to hold the front. Replaces your current Skeleton.",
  mpCost: 9,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: skeleton,
    source: { archetypeId: "summon-skeleton" },
  },
};

/** Necromancer: shadow damage over time on one foe, past cover. */
export const wither: Skill = {
  id: "wither",
  name: "Wither",
  category: "spell",
  description:
    "Rots one enemy you can see, even behind cover: shadow damage over time.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "status",
    status: {
      id: "withered",
      name: "Withered",
      effect: "damage",
      harmful: true,
      damageType: "shadow",
      stat: "magic",
      power: 0.3,
      interval: 50,
      ticks: 5,
    },
  },
};

/** Necromancer: shadow on a plus that heals it by a quarter of the harm. */
export const soulHarvest: Skill = {
  id: "soul-harvest",
  name: "Soul Harvest",
  category: "spell",
  description:
    "Shadow damage on an enemy and its four neighbours; heals you by a quarter of the damage dealt.",
  mpCost: 8,
  target: "enemy",
  area: "plus",
  effect: {
    type: "damage",
    kind: "magical",
    element: "shadow",
    power: 0.6,
    drain: 0.25,
  },
};

/** The Necromancer's skills. */
export const NECROMANCER_SKILLS = [raiseSkeleton, wither, soulHarvest];

/** The Skeleton as a summon type, for char to show and compile. */
export function skeletonSummon(): Archetype {
  return summonFromStarter(skeleton);
}

/**
 * The Necromancer: frail and slow, with deep MP and strong magic, and at
 * home in shadow.
 */
export function necromancer(): Archetype {
  return {
    id: "class-necromancer",
    name: "Necromancer",
    kind: "class",
    portrait: "necromancer",
    baseStats: {
      maxHp: 85,
      maxMp: 40,
      attack: 6,
      magic: 18,
      defence: 7,
      spirit: 12,
      speed: 9,
    },
    weapon: {
      ...structuredClone(staff),
      id: "class-necromancer-weapon",
      name: "Bone Staff",
      damageType: "shadow",
    },
    proficiencies: ["staff", "wand", "focus", "cloth"],
    skills: NECROMANCER_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { shadow: 0.5 },
    preferredRow: 2,
    comesFrom: ["class-summoner", "class-enchanter"],
  };
}
