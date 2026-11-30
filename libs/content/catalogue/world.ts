import type {
  Archetype,
  Character,
  Gear,
  GearCategory,
  Library,
  Skill,
  Stats,
  Weapon,
} from "@jforge/rules/core";
import * as content from "./starter";

// The world's content: enemy types to meet and gear to find, built from
// the starter weapons and skills, and the starter skills those enemies use. jrpg
// picks the enemies (@jforge/content/jrpg). Enemy ids start with
// "enemy-", gear ids with its slot: "weapon-", "offhand-", "armour-" or
// "accessory-".

const c = content;

// The world's own skills, for enemies the starter skills don't fit.

/** Slime: Regen on itself, by its attack, since it has no magic. */
export const regrow: Skill = {
  id: "regrow",
  name: "Regrow",
  category: "skill",
  description:
    "The slime knits itself back together: it heals a little every few moments for a while.",
  mpCost: 10,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "regrow",
      name: "Regrow",
      effect: "heal",
      harmful: false,
      stat: "attack",
      power: 0.8,
      interval: 30,
      ticks: 5,
    },
  },
};

/** Giant Spider: a light bite that pins its prey in web. */
const pinningWeb: Skill = {
  id: "pinning-web",
  name: "Pinning Web",
  category: "skill",
  description:
    "Spits web (x0.5) that pins its target: speed x0.7 for a while if it survives.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.5, leaves: "pin" },
};

type StatRow = [
  maxHp: number,
  maxMp: number,
  attack: number,
  magic: number,
  defence: number,
  spirit: number,
  speed: number,
];
const stats = ([
  maxHp,
  maxMp,
  attack,
  magic,
  defence,
  spirit,
  speed,
]: StatRow): Stats => ({ maxHp, maxMp, attack, magic, defence, spirit, speed });

function archetype(
  kind: Archetype["kind"],
  id: string,
  name: string,
  portrait: string,
  base: StatRow,
  weapon: Weapon,
  preferredRow: number,
  skills: string[] = [],
  traits: Archetype["traits"] = [],
): Archetype {
  return {
    id: `${kind}-${id}`,
    name,
    kind,
    portrait,
    baseStats: stats(base),
    weapon: { ...weapon, id: `${kind}-${id}-weapon` },
    skills,
    traits,
    preferredRow,
  };
}

export const WORLD_ENEMIES: Archetype[] = [
  archetype(
    "enemy",
    "wolf",
    "Wolf",
    "wolf",
    [50, 10, 15, 0, 5, 4, 16],
    c.fangs,
    0,
    [c.rend.id],
    ["beast"],
  ),
  archetype(
    "enemy",
    "slime",
    "Slime",
    "slime",
    [90, 20, 10, 0, 8, 6, 7],
    c.slam,
    0,
    [regrow.id],
    ["ooze"],
  ),
  {
    ...archetype(
      "enemy",
      "viper",
      "Viper",
      "viper",
      [38, 10, 11, 0, 3, 4, 17],
      c.venomFangs,
      0,
      [c.weakeningStrike.id],
      ["beast", "reptile"],
    ),
    // Immune to its own venom.
    resistances: { poison: 0 },
  },
  archetype(
    "enemy",
    "bandit",
    "Bandit Archer",
    "bandit",
    [48, 12, 13, 0, 5, 5, 12],
    c.bow,
    2,
    [c.aimedShot.id],
  ),
  archetype(
    "enemy",
    "witch",
    "Hedge Witch",
    "witch",
    [42, 30, 4, 13, 4, 9, 11],
    c.staff,
    2,
    [c.firebolt.id, c.slow.id, c.fireball.id],
  ),
  archetype(
    "enemy",
    "priest",
    "Bone Priest",
    "priest",
    [50, 35, 5, 11, 5, 11, 10],
    c.staff,
    2,
    [c.heal.id, c.regen.id, c.revive.id],
    ["undead"],
  ),
  archetype(
    "enemy",
    "golem",
    "Stone Golem",
    "golem",
    [130, 10, 17, 0, 14, 6, 6],
    c.slam,
    0,
    [c.shieldBash.id],
    ["stone"],
  ),
  archetype(
    "enemy",
    "imp",
    "Imp",
    "imp-enemy",
    [36, 20, 9, 12, 4, 7, 15],
    c.claws,
    1,
    [c.firebolt.id],
    ["demon"],
  ),
  archetype(
    "enemy",
    "raider",
    "Raider",
    "raider",
    [70, 8, 15, 0, 9, 5, 11],
    c.spear,
    0,
    [c.skewer.id],
  ),
  archetype(
    "enemy",
    "skeleton",
    "Skeleton Guard",
    "skeleton-guard",
    [75, 12, 13, 0, 12, 4, 9],
    c.sword,
    0,
    [c.shieldWall.id],
    ["undead"],
  ),
  archetype(
    "enemy",
    "spider",
    "Giant Spider",
    "spider",
    [55, 15, 12, 0, 5, 5, 14],
    c.fangs,
    1,
    [pinningWeb.id],
    ["beast"],
  ),
  archetype(
    "enemy",
    "cultist",
    "Cultist",
    "cultist",
    [40, 30, 4, 12, 4, 8, 11],
    c.staff,
    2,
    [c.curse.id],
  ),
];

const add = (stat: keyof Stats, value: number) => ({
  stat,
  op: "add" as const,
  value,
});
const mul = (stat: keyof Stats, value: number) => ({
  stat,
  op: "mul" as const,
  value,
});
const held = (
  id: string,
  name: string,
  category: GearCategory,
  weapon: Weapon,
  bonuses: Gear["bonuses"],
): Gear => ({
  id: `weapon-${id}`,
  name,
  slot: "weapon",
  category,
  bonuses,
  weapon: { ...weapon, id: `weapon-${id}`, name },
});
const worn = (
  category: GearCategory,
  id: string,
  name: string,
  bonuses: Gear["bonuses"],
): Gear => ({
  id: `armour-${id}`,
  name,
  slot: "armour",
  category,
  bonuses,
});
const accessory = (
  id: string,
  name: string,
  bonuses: Gear["bonuses"],
): Gear => ({
  id: `accessory-${id}`,
  name,
  slot: "accessory",
  bonuses,
});

const shield = (
  id: string,
  name: string,
  block: number,
  bonuses: Gear["bonuses"],
): Gear => ({
  id: `offhand-${id}`,
  name,
  slot: "offHand",
  category: "shield",
  block,
  bonuses,
});
const focus = (id: string, name: string, bonuses: Gear["bonuses"]): Gear => ({
  id: `offhand-${id}`,
  name,
  slot: "offHand",
  category: "focus",
  bonuses,
});
const axe: Weapon = { ...c.sword, damageType: "chop" };
const mace: Weapon = { ...c.sword, damageType: "blunt" };
// A wand only casts: unlike a staff it is never swung (no `close`).
const wand: Weapon = {
  id: c.staff.id,
  name: c.staff.name,
  columns: c.staff.columns,
  depth: c.staff.depth,
  damageType: "arcane",
  kind: "ranged",
};
const fireStaff: Weapon = { ...c.staff, damageType: "fire" };
const holyStaff: Weapon = { ...c.staff, damageType: "holy" };

export const WORLD_GEAR: Gear[] = [
  held("blade", "Steel Sword", "sword", c.sword, [add("attack", 7)]),
  held("axe", "War Axe", "axe", axe, [add("attack", 11), mul("speed", 0.9)]),
  held("mace", "Iron Mace", "mace", mace, [
    add("attack", 6),
    add("defence", 2),
  ]),
  held("dagger", "Steel Dagger", "dagger", c.daggers, [
    add("attack", 3),
    mul("speed", 1.1),
  ]),
  held("greatsword", "Claymore", "greatsword", c.sword, [add("attack", 12)]),
  held("greataxe", "Great Axe", "greataxe", axe, [
    add("attack", 16),
    mul("speed", 0.9),
  ]),
  held("maul", "War Maul", "maul", mace, [
    add("attack", 12),
    add("defence", 3),
  ]),
  held("spear", "Ash Spear", "spear", c.spear, [add("attack", 5)]),
  held("longbow", "Longbow", "bow", c.bow, [add("attack", 6)]),
  held("halberd", "Bardiche", "halberd", c.halberd, [add("attack", 6)]),
  held("crossbow", "Heavy Crossbow", "crossbow", c.crossbow, [
    add("attack", 8),
  ]),
  held("rod", "Ember Rod", "staff", fireStaff, [add("magic", 7)]),
  held("crook", "Shepherd's Crook", "staff", holyStaff, [
    add("magic", 3),
    add("spirit", 5),
  ]),
  held("wand", "Ash Wand", "wand", wand, [add("magic", 4)]),
  shield("kite", "Kite Shield", 0.5, [add("defence", 2)]),
  shield("tower", "Tower Shield", 0.6, [add("defence", 4), mul("speed", 0.9)]),
  focus("orb", "Seer's Orb", [add("magic", 5), add("maxMp", 10)]),
  focus("tome", "Black Tome", [add("magic", 9), add("spirit", -3)]),
  worn("heavy", "plate", "Plate Armour", [
    add("defence", 12),
    mul("speed", 0.85),
  ]),
  worn("heavy", "scale", "Scale Mail", [
    add("defence", 7),
    add("maxHp", 15),
    mul("speed", 0.95),
  ]),
  worn("light", "coat", "Ranger's Coat", [
    add("defence", 3),
    mul("speed", 1.05),
  ]),
  worn("light", "jerkin", "Leather Jerkin", [
    add("defence", 4),
    add("maxHp", 10),
  ]),
  worn("robe", "cloak", "Warded Cloak", [add("spirit", 9)]),
  worn("robe", "vestments", "Vestments", [add("maxMp", 20), add("spirit", 3)]),
  accessory("amulet", "Amulet of Vigour", [add("maxHp", 25)]),
  accessory("band", "Power Band", [add("attack", 4)]),
  accessory("charm", "Sage's Charm", [add("magic", 4), add("maxMp", 10)]),
  accessory("bracers", "Iron Bracers", [add("defence", 5)]),
  accessory("boots", "Fleet Boots", [mul("speed", 1.2), add("defence", -2)]),
];

export const WORLD_SKILLS = [
  c.aimedShot,
  c.firebolt,
  c.fireball,
  c.slow,
  c.haste,
  c.quicken,
  c.heal,
  c.regen,
  c.cure,
  c.revive,
  c.skewer,
  c.shadowstep,
  c.vanish,
  c.aegis,
  c.rend,
  regrow,
  c.weakeningStrike,
  c.shieldBash,
  c.shieldWall,
  pinningWeb,
  c.curse,
];

const enemy = (type: Archetype): Character => ({
  id: `${type.id}-1`,
  name: type.name,
  archetypeId: type.id,
  gear: {},
});

/** The world's enemy type ids, in order. */
export const WORLD_ENEMY_IDS: string[] = WORLD_ENEMIES.map((a) => a.id);

/**
 * `library` with the world's content after its own: the skills it lacks,
 * the gear, the enemy types and one character of each.
 */
export function withWorldContent(library: Library): Library {
  const have = new Set(library.skills.map((s) => s.id));
  return {
    ...library,
    skills: [
      ...library.skills,
      ...WORLD_SKILLS.filter((s) => !have.has(s.id)).map((s) =>
        structuredClone(s),
      ),
    ],
    gear: [...library.gear, ...WORLD_GEAR],
    archetypes: [...library.archetypes, ...WORLD_ENEMIES],
    characters: [...library.characters, ...WORLD_ENEMIES.map(enemy)],
  };
}
