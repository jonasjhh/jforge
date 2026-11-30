import type { Archetype, Skill } from "@jforge/rules/core";
import { fireball, frostLance, lightningBolt, staff } from "./starter";

// The Elementalist, a third-level class from the Mage: the master of fire,
// cold and lightning. It holds the elemental spells the Mage gave up for
// arcane ones, and its own signature spell, Firewall.

/**
 * Its signature: sets an enemy row alight. Whoever stands there burns at
 * each tick, whoever walks in too, until they step out (see ground.ts).
 */
export const firewall: Skill = {
  id: "firewall",
  name: "Firewall",
  category: "spell",
  description:
    "Sets an enemy row alight: whoever stands there burns (x0.3 every 50, 5 times) until they step out. One per caster; it burns on if you fall.",
  mpCost: 10,
  target: "enemy",
  area: "row",
  effect: {
    type: "ground",
    ground: {
      id: "firewall",
      name: "Firewall",
      effect: "damage",
      harmful: true,
      damageType: "fire",
      stat: "magic",
      power: 0.3,
      interval: 50,
      ticks: 5,
    },
  },
};

export const ELEMENTALIST_SKILLS: Skill[] = [
  fireball,
  frostLance,
  lightningBolt,
  firewall,
];

export function elementalist(): Archetype {
  return {
    id: "class-elementalist",
    name: "Elementalist",
    kind: "class",
    portrait: "elementalist",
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
    proficiencies: ["staff", "wand", "focus", "cloth"],
    skills: ELEMENTALIST_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 2,
    comesFrom: ["class-mage"],
  };
}
