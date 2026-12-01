import * as content from "../starter";
import { catalogue as starterLibrary } from "..";
import type { Archetype, Character, Library } from "@jforge/rules/core";

const { cleave, fireball, firebolt, heal } = content;

/** Two classes designed in char (not the starter ones), as tests' examples. */
export const DESIGNED_CLASSES: Archetype[] = [
  {
    id: "type-sentry",
    name: "Sentry",
    kind: "class",
    portrait: "warrior",
    baseStats: {
      maxHp: 110,
      maxMp: 10,
      attack: 16,
      magic: 4,
      defence: 12,
      spirit: 8,
      speed: 10,
    },
    weapon: {
      id: "type-sentry-weapon",
      name: "Fists",
      columns: 1,
      depth: 1,
      damageType: "blunt",
      kind: "melee",
    },
    skills: [cleave.id],
    traits: [],
    preferredRow: 0,
    proficiencies: ["sword", "spear", "mail"],
  },
  {
    id: "type-lorekeeper",
    name: "Lorekeeper",
    kind: "class",
    portrait: "mage",
    baseStats: {
      maxHp: 70,
      maxMp: 40,
      attack: 6,
      magic: 16,
      defence: 6,
      spirit: 12,
      speed: 11,
    },
    weapon: {
      id: "type-lorekeeper-weapon",
      name: "Fists",
      columns: 1,
      depth: 1,
      damageType: "blunt",
      kind: "melee",
    },
    skills: [firebolt.id, heal.id, fireball.id],
    traits: [],
    preferredRow: 2,
    proficiencies: ["staff", "focus", "cloth"],
  },
];

/** A character of each designed class, in the starter's gear. */
export const DESIGNED_CHARACTERS: Character[] = [
  {
    id: "unit-1",
    name: "Bram",
    archetypeId: "type-sentry",
    gear: { weapon: "weapon-sword", body: "armour-mail" },
  },
  {
    id: "unit-2",
    name: "Ilse",
    archetypeId: "type-lorekeeper",
    gear: { weapon: "weapon-staff", body: "armour-robe" },
  },
];

/**
 * The starter library with the designed classes and their characters
 * first: Bram (Sentry), Ilse (Lorekeeper), then the starter's own.
 */
export function designedLibrary(): Library {
  const library = starterLibrary();
  return {
    ...library,
    archetypes: [...DESIGNED_CLASSES, ...library.archetypes],
    characters: [...DESIGNED_CHARACTERS, ...library.characters],
  };
}
