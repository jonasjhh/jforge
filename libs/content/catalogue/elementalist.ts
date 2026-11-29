import type { Archetype, Skill } from "@jforge/rules/core";
import { fireball, frostLance, lightningBolt, staff } from "./starter";

// The Elementalist, a third-level class from the Mage: the master of fire,
// cold and lightning. It holds the elemental spells the Mage gave up for
// arcane ones; its own signature spell is still to come.

export const ELEMENTALIST_SKILLS: Skill[] = [
  fireball,
  frostLance,
  lightningBolt,
];

export function elementalist(): Archetype {
  return {
    id: "class-elementalist",
    name: "Elementalist",
    kind: "class",
    portrait: "mage",
    baseStats: {
      maxHp: 76,
      maxMp: 55,
      attack: 6,
      magic: 21,
      defence: 7,
      spirit: 17,
      speed: 10,
    },
    weapon: {
      ...structuredClone(staff),
      id: "class-elementalist-weapon",
      name: "Elemental Staff",
      damageType: "fire",
    },
    proficiencies: ["staff", "focus", "robe"],
    skills: ELEMENTALIST_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 2,
    comesFrom: ["class-mage"],
  };
}
