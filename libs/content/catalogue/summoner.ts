import type { Archetype, Creature, Skill } from "@jforge/rules/core";
import { summonFromStarter } from "./classes";

// The Summoner, a tier-1 class from the Scholar: frail itself, it fights
// with creatures, a different one for each situation. Its Sprites are
// little marksmen, its Treant draws the enemies' blows. It keeps three
// creatures at once, in any mix.
// In no game until it has more skills.

/** The Summoner's Sprite: frail, it shoots magic from wherever it stands. */
export const sprite: Creature = {
  id: "sprite",
  name: "Sprite",
  stats: {
    maxHp: 12,
    maxMp: 0,
    // What x0.6 of the Summoner's magic is at level 1; what it has in battle
    // goes by the summoner's magic then (attackPerMagic).
    attack: 12,
    magic: 0,
    defence: 2,
    spirit: 6,
    speed: 12,
  },
  weapon: {
    id: "sprite-spark",
    name: "Spark",
    columns: "any",
    depth: 1,
    damageType: "arcane",
    kind: "ranged",
    natural: true,
  },
  skills: [],
  traits: [],
  preferredRow: 1,
};

/** How many creatures one Summoner may have, in any mix. */
const CREATURES = 3;

/** Summoner: one more Sprite. */
export const summonSprite: Skill = {
  id: "summon-sprite",
  name: "Summon Sprite",
  category: "spell",
  description:
    "Summons a Sprite you control into an empty cell on your side: it shoots the front-most enemy of any column (its attack is x0.6 your magic), but has little HP. You keep three creatures in all; a fourth replaces the oldest.",
  mpCost: 5,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: sprite,
    total: CREATURES,
    attackPerMagic: 0.6,
    source: { archetypeId: "summon-sprite" },
  },
};

/** The Summoner's Treant: slow and hard to fell, it hits only a little. */
export const treant: Creature = {
  id: "treant",
  name: "Treant",
  stats: {
    maxHp: 50,
    maxMp: 0,
    attack: 10,
    magic: 0,
    defence: 18,
    spirit: 10,
    speed: 7,
  },
  weapon: {
    id: "treant-boughs",
    name: "Boughs",
    columns: 1,
    depth: 1,
    damageType: "blunt",
    kind: "melee",
    natural: true,
  },
  skills: [],
  traits: [],
  preferredRow: 0,
};

/** Summoner: a Treant that taunts for as long as it stands. */
export const summonTreant: Skill = {
  id: "summon-treant",
  name: "Summon Treant",
  category: "spell",
  description:
    "Summons a Treant you control into an empty cell on your side: slow, but hard to fell, and enemies that can single it out must. You keep three creatures in all; a fourth replaces the oldest.",
  mpCost: 8,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: treant,
    total: CREATURES,
    taunts: true,
    source: { archetypeId: "summon-treant" },
  },
};

/** The Summoner's skills. */
export const SUMMONER_SKILLS: Skill[] = [summonSprite, summonTreant];

/** The Summoner's creatures as summon types, for char to show and compile. */
export function summonerSummons(): Archetype[] {
  return [sprite, treant].map(summonFromStarter);
}
