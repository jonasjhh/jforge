import type { Archetype, Creature, Skill } from "@jforge/rules/core";
import { summonFromStarter } from "./classes";

// The Summoner, a tier-1 class from the Scholar: frail itself, it fights
// with creatures, a different one for each situation. Its Sprites are
// little marksmen, up to three at once.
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

/** How many Sprites one Summoner may have. */
const SPRITES = 3;

/** Summoner: one more Sprite, up to three. */
export const summonSprite: Skill = {
  id: "summon-sprite",
  name: "Summon Sprite",
  category: "spell",
  description:
    "Summons a Sprite you control into an empty cell on your side: it shoots the front-most enemy of any column (its attack is x0.6 your magic), but has little HP. Three at most; a fourth replaces the oldest.",
  mpCost: 5,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: sprite,
    limit: SPRITES,
    attackPerMagic: 0.6,
    source: { archetypeId: "summon-sprite" },
  },
};

/** The Summoner's skills. */
export const SUMMONER_SKILLS: Skill[] = [summonSprite];

/** The Sprite as a summon type, for char to show and compile. */
export function spriteSummon(): Archetype {
  return summonFromStarter(sprite);
}
