import { MELEE_WEAPONS, type Archetype, type Skill } from "@jforge/rules/core";
import { sword } from "./starter";

// The Eldritch Knight, a third-level class from the Fighter and the Mage:
// a front-line swordsman who turns his own HP into shadow power. Blood
// Pact spends HP, Shadow Edge wins it back, Umbral Sweep finishes a crowd.

/** Eldritch Knight: a shadow cut that heals him by part of the damage. */
export const shadowEdge: Skill = {
  id: "shadow-edge",
  name: "Shadow Edge",
  category: "spell",
  description:
    "A cut wreathed in shadow (x1.2, shadow damage) that heals you by 30% of the damage dealt.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.2, element: "shadow", drain: 0.3 },
};

/**
 * Eldritch Knight: a low wave of shadow rolling forward from him, three
 * columns wide, through every row in front of him, his own side's too.
 */
export const umbralSweep: Skill = {
  id: "umbral-sweep",
  name: "Umbral Sweep",
  category: "spell",
  description:
    "A wave of shadow rolls forward from you, three columns wide, to the enemy back row: x0.4 shadow damage, half from attack and half from magic, less on each row it passes, and up to x2.5 on the wounded. It hits your own rows in front of you too.",
  mpCost: 10,
  target: "self",
  area: "wave",
  effect: {
    type: "strike",
    power: 0.4,
    element: "shadow",
    magicShare: 0.5,
    wounded: 1.5,
  },
};

/** Eldritch Knight: pays HP for a while of harder blows. */
export const bloodPact: Skill = {
  id: "blood-pact",
  name: "Blood Pact",
  category: "spell",
  description: "Pay 15 HP: your attack x1.4 for a while.",
  mpCost: 2,
  hpCost: 15,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Blood Pact",
      stat: "attack",
      op: "mul",
      value: 1.4,
      duration: 150,
      harmful: false,
    },
  },
};

/** The Eldritch Knight's skills. */
export const ELDRITCH_KNIGHT_SKILLS = [shadowEdge, umbralSweep, bloodPact];

/**
 * The Eldritch Knight: near the Fighter in attack and HP, with some magic
 * and MP, but little spirit, so spells hurt him; shadow hurts him less.
 */
export function eldritchKnight(): Archetype {
  return {
    id: "class-eldritch-knight",
    name: "Eldritch Knight",
    kind: "class",
    portrait: "eldritch-knight",
    baseStats: {
      maxHp: 115,
      maxMp: 26,
      attack: 20,
      magic: 14,
      defence: 15,
      spirit: 7,
      speed: 10,
    },
    weapon: {
      ...structuredClone(sword),
      id: "class-eldritch-knight-weapon",
      name: "Greatsword",
    },
    proficiencies: [...MELEE_WEAPONS, "heavy", "light"],
    skills: ELDRITCH_KNIGHT_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { shadow: 0.5 },
    preferredRow: 0,
    comesFrom: ["class-fighter", "class-mage"],
  };
}
