import type { Archetype, Creature, Skill } from "@jforge/rules/core";
import { summonFromStarter } from "./classes";
import { marker } from "./statuses";

// The Enchanter, a tier-1 class from the Scholar: it fights through what
// it lays on others. A Magic Blade does its cutting, it strengthens the
// armour an ally wears and sends an illusion to take a blow for one, and it
// works on effects: Enfeeble and Brittle Armour lay them on an enemy,
// Prolong makes them last and Unravel tears them off an enemy as damage.

/** The Enchanter's Magic Blade: all edge, soon to strike, and a blow breaks it. */
export const magicBlade: Creature = {
  id: "magic-blade",
  name: "Magic Blade",
  stats: {
    maxHp: 14,
    maxMp: 0,
    // Twice the Enchanter's magic at level 1; what it has in battle goes by
    // the summoner's magic then (attackPerMagic).
    attack: 34,
    magic: 0,
    defence: 2,
    spirit: 2,
    speed: 14,
  },
  weapon: {
    id: "enchanted-edge",
    name: "Enchanted Edge",
    columns: 1,
    depth: 1,
    damageType: "slash",
    kind: "melee",
    natural: true,
    startGauge: 700,
  },
  skills: [],
  traits: ["construct"],
  preferredRow: 0,
};

/** Enchanter: a sword that fights by itself; replaces the old one. */
export const summonMagicBlade: Skill = {
  id: "summon-magic-blade",
  name: "Summon Magic Blade",
  category: "spell",
  description:
    "Summons a floating sword you control into an empty cell on your side: it strikes soon and hard in melee (its attack is x2 your magic), but breaks at a touch. Replaces your current Magic Blade.",
  mpCost: 8,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: magicBlade,
    attackPerMagic: 2,
    source: { archetypeId: "summon-magic-blade" },
  },
};

/** Enchanter: the armour an ally wears protects far better for a while. */
export const reinforceArmour: Skill = {
  id: "reinforce-armour",
  name: "Reinforce Armour",
  category: "spell",
  description:
    "Enchants the armour an ally wears: for a while it gives x2.5 its defence (at least 6 more). Only on someone wearing armour.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: {
    type: "reinforce",
    name: "Reinforce Armour",
    factor: 2.5,
    least: 6,
    duration: 150,
  },
};

/** Enchanter: an illusion takes the next blow meant for an ally. */
export const mirrorImage: Skill = {
  id: "mirror-image",
  name: "Mirror Image",
  category: "spell",
  description:
    "Hides one ally behind an illusion for a long while: the next single-target attack, skill or spell that would hit them strikes the illusion instead. Areas and damage over time get through.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: marker({
      id: "mirror-image",
      name: "Mirror Image",
      effect: "mirrorImage",
      interval: 300,
    }),
  },
};

/** Enchanter: tears every harmful effect off an enemy, as damage. */
export const unravel: Skill = {
  id: "unravel",
  name: "Unravel",
  category: "spell",
  description:
    "Tears every harmful effect off one enemy you can see, even behind cover: arcane damage x0.5 for each, up to x2.5.",
  mpCost: 8,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "damage",
    kind: "magical",
    element: "arcane",
    power: 0.5,
    unravel: 2.5,
  },
};

/** Enchanter: what is on a unit already lasts longer. */
export const prolong: Skill = {
  id: "prolong",
  name: "Prolong",
  category: "spell",
  description:
    "Everything helpful on an ally, or harmful on an enemy you can see, lasts half as long again. Each effect can be prolonged once.",
  mpCost: 6,
  target: "any",
  area: "single",
  ignoreCover: true,
  effect: { type: "prolong", share: 0.5 },
};

/** Enchanter: an enemy's blows and spells lose their strength for a while. */
export const enfeeble: Skill = {
  id: "enfeeble",
  name: "Enfeeble",
  category: "spell",
  description:
    "Saps one enemy you can see, even behind cover: for a while every hit it deals, weapon or spell, is x0.7.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "status",
    status: marker({
      id: "enfeebled",
      name: "Enfeebled",
      effect: "weaken",
      harmful: true,
      interval: 150,
      dealt: 0.7,
    }),
  },
};

/** Enchanter: an ally's weapon cuts with the Enchanter's magic for a while. */
export const arcaneEdge: Skill = {
  id: "arcane-edge",
  name: "Arcane Edge",
  category: "spell",
  description:
    "Charges an ally's weapon with your magic: for a while each of their attacks and weapon skills that lands deals arcane damage besides (x0.5 of your magic). Works on your Magic Blade.",
  mpCost: 5,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: marker({
      id: "arcane-edge",
      name: "Arcane Edge",
      effect: "arcaneEdge",
      stat: "magic",
      power: 0.5,
      interval: 240,
    }),
  },
};

/** Enchanter: Reinforce Armour's dark twin: an enemy's defence halved and more. */
export const brittleArmour: Skill = {
  id: "brittle-armour",
  name: "Brittle Armour",
  category: "spell",
  description:
    "Turns the armour or hide of one enemy you can see brittle, even behind cover: for a while its defence is halved, then 10 less, even below 0. Best on the heavily armoured.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "modify",
    modifier: {
      name: "Brittle Armour",
      stat: "defence",
      op: "mul",
      value: 0.5,
      less: 10,
      duration: 150,
      harmful: true,
    },
  },
};

/** Enchanter: an ally's shots find their way past cover for a while. */
export const trueFlight: Skill = {
  id: "true-flight",
  name: "True Flight",
  category: "spell",
  description:
    "Guides an ally's shots: for a while their ranged weapon's attacks and skills ignore cover and deal x1.2. Only on someone holding a ranged weapon.",
  mpCost: 5,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: marker({
      id: "true-flight",
      name: "True Flight",
      effect: "trueFlight",
      interval: 240,
      shots: 1.2,
    }),
  },
};

/** Enchanter: takes part of what an ally suffers on itself for a while. */
export const soulLink: Skill = {
  id: "soul-link",
  name: "Soul Link",
  category: "spell",
  description:
    "Links your soul to another ally's: for a while you take 40% of all damage they would take, from hits, spells, poison and the like.",
  mpCost: 5,
  target: "ally",
  area: "single",
  notSelf: true,
  effect: {
    type: "status",
    status: marker({
      id: "soul-link",
      name: "Soul Link",
      effect: "soulLink",
      interval: 240,
    }),
  },
};

/** The Enchanter's skills. jrpg sets their places in its talent tree. */
export const ENCHANTER_SKILLS: Skill[] = [
  summonMagicBlade,
  reinforceArmour,
  mirrorImage,
  unravel,
  prolong,
  enfeeble,
  arcaneEdge,
  brittleArmour,
  trueFlight,
  soulLink,
];

/** The Magic Blade as a summon type, for char to show and compile. */
export function magicBladeSummon(): Archetype {
  return summonFromStarter(magicBlade);
}
