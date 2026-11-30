import type { Archetype, Skill } from "@jforge/rules/core";
import { sword } from "./starter";

// The Frostguard, a third-level class from the Warrior and the Mage: a
// front-line phalanx of ice who slows whoever fights it. Freezing Strike
// chills its target, Frost Armour shields it, hardens it and chills each
// melee attacker until the shield is spent and the armour shatters, and
// Frost Nova sweeps the enemy front row with cold.

/** Frostguard: a blade blow that chills its target. */
export const freezingStrike: Skill = {
  id: "freezing-strike",
  name: "Freezing Strike",
  category: "skill",
  description: "A frozen blade blow (x1.0) that chills its target, slowing it.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, leaves: "chill" },
};

/** Frostguard: a shield of ice that hardens it and chills melee attackers. */
export const frostArmour: Skill = {
  id: "frost-armour",
  name: "Frost Armour",
  category: "spell",
  description:
    "Encase yourself in ice for a long while: it absorbs 2.5 x your magic in damage, gives defence x1.3 and chills every melee attacker. When the shield is spent, the armour shatters.",
  mpCost: 8,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "frostArmour",
      name: "Frost Armour",
      effect: "frostArmour",
      harmful: false,
      stat: "magic",
      power: 2.5,
      interval: 300,
      ticks: 1,
      defence: 1.3,
    },
  },
};

/** Frostguard: cold over the whole enemy front row. */
export const frostNova: Skill = {
  id: "frost-nova",
  name: "Frost Nova",
  category: "spell",
  description: "A burst of ice over the whole enemy front row: cold x0.7.",
  mpCost: 8,
  target: "enemy",
  area: "row",
  frontRow: true,
  effect: { type: "damage", kind: "magical", element: "cold", power: 0.7 },
};

/** The Frostguard's skills. */
export const FROSTGUARD_SKILLS = [freezingStrike, frostArmour, frostNova];

/** The Frostguard: a slow, sturdy front-liner with a frozen blade. */
export function frostguard(): Archetype {
  return {
    id: "class-frostguard",
    name: "Frostguard",
    kind: "class",
    portrait: "frostguard",
    baseStats: {
      maxHp: 135,
      maxMp: 30,
      attack: 15,
      magic: 12,
      defence: 22,
      spirit: 14,
      speed: 8,
    },
    weapon: {
      ...structuredClone(sword),
      id: "class-frostguard-weapon",
      name: "Frost Blade",
      damageType: "cold",
    },
    proficiencies: ["sword", "axe", "mace", "shield", "heavy"],
    skills: FROSTGUARD_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 0,
    comesFrom: ["class-warrior", "class-mage"],
  };
}
