import * as content from "./starter";
import { ELDRITCH_KNIGHT_SKILLS, eldritchKnight } from "./eldritchKnight";
import { SPELLBLADE_SKILLS, spellblade } from "./spellblade";
import { RANGER_SKILLS, falconSummon, ranger } from "./ranger";
import { NECROMANCER_SKILLS, necromancer, skeletonSummon } from "./necromancer";
import { DRUID_SKILLS, druid } from "./druid";
import { STORMCALLER_SKILLS, stormcaller } from "./stormcaller";
import { CLERIC_SKILLS, cleric } from "./cleric";
import {
  LIBRARY_VERSION,
  type Archetype,
  type Library,
} from "@jforge/rules/core";

const {
  bow,
  cleave,
  daggers,
  fireball,
  firebolt,
  grimoire,
  heal,
  spear,
  staff,
  sword,
  tome,
} = content;

/**
 * The catalogue's own designs, beside the starter classes: a few skills
 * and gear lifted from the starter content, the goblin, the class graph's
 * base classes and the rest of its second level, and its third-level
 * classes so far (the Eldritch Knight, the Spellblade, the Ranger with
 * its Falcon, the Necromancer with its Skeleton, the Druid, the
 * Stormcaller and the Cleric), and third-level classes placed in the
 * graph but not designed yet.
 */
export function designs(): Library {
  return {
    version: LIBRARY_VERSION,
    skills: [
      cleave,
      firebolt,
      fireball,
      heal,
      ...ELDRITCH_KNIGHT_SKILLS,
      ...SPELLBLADE_SKILLS,
      ...RANGER_SKILLS,
      ...NECROMANCER_SKILLS,
      ...DRUID_SKILLS,
      ...STORMCALLER_SKILLS,
      ...CLERIC_SKILLS,
    ].map((s) => structuredClone(s)),
    gear: [
      {
        id: "weapon-sword",
        name: "Iron Sword",
        slot: "weapon",
        category: "blade",
        bonuses: [{ stat: "attack", op: "add", value: 6 }],
        weapon: { ...sword, id: "weapon-sword", name: "Iron Sword" },
      },
      {
        id: "weapon-bow",
        name: "Short Bow",
        slot: "weapon",
        category: "bow",
        bonuses: [{ stat: "attack", op: "add", value: 4 }],
        weapon: { ...bow, id: "weapon-bow", name: "Short Bow" },
      },
      {
        id: "weapon-staff",
        name: "Oak Staff",
        slot: "weapon",
        category: "staff",
        bonuses: [{ stat: "magic", op: "add", value: 6 }],
        weapon: { ...staff, id: "weapon-staff", name: "Oak Staff" },
      },
      {
        id: "armour-mail",
        name: "Chain Mail",
        slot: "armour",
        category: "heavy",
        bonuses: [
          { stat: "defence", op: "add", value: 8 },
          { stat: "speed", op: "mul", value: 0.9 },
        ],
      },
      {
        id: "armour-robe",
        name: "Silk Robe",
        slot: "armour",
        category: "robe",
        bonuses: [
          { stat: "spirit", op: "add", value: 6 },
          { stat: "maxMp", op: "add", value: 15 },
        ],
      },
      {
        id: "accessory-ring",
        name: "Swift Ring",
        slot: "accessory",
        bonuses: [{ stat: "speed", op: "mul", value: 1.15 }],
      },
    ],
    archetypes: [
      {
        id: "enemy-goblin",
        name: "Goblin",
        kind: "enemy",
        portrait: "wolf",
        baseStats: {
          maxHp: 45,
          maxMp: 0,
          attack: 14,
          magic: 0,
          defence: 6,
          spirit: 4,
          speed: 12,
        },
        weapon: {
          id: "enemy-goblin-weapon",
          name: "Rusty Knife",
          columns: 1,
          depth: 1,
          damageType: "slash",
          kind: "melee",
        },
        skills: [],
        traits: [],
        preferredRow: 0,
      },
      ...baseClasses(),
      ...secondClasses(),
      eldritchKnight(),
      spellblade(),
      ranger(),
      falconSummon(),
      necromancer(),
      skeletonSummon(),
      druid(),
      stormcaller(),
      cleric(),
      ...thirdPlaceholders(),
    ],
    characters: [
      {
        id: "unit-3",
        name: "Goblin",
        archetypeId: "enemy-goblin",
        gear: {},
      },
    ],
  };
}

/**
 * The base classes of the class graph (see docs/progression.md, section 6):
 * strength, agility and magic, where every path starts. They have no skills
 * yet and no game uses them yet; their stats are close to the starter
 * Fighter, Rogue, and Mage and Healer.
 */
function baseClasses(): Archetype[] {
  const base = (
    id: string,
    name: string,
    portrait: string,
    rest: ClassShape,
  ): Archetype => skillless(id, name, portrait, rest);
  return [
    base("class-squire", "Squire", "fighter", {
      baseStats: {
        maxHp: 120,
        maxMp: 10,
        attack: 22,
        magic: 4,
        defence: 18,
        spirit: 8,
        speed: 10,
      },
      weapon: sword,
      preferredRow: 0,
      proficiencies: ["blade", "polearm", "heavy", "light"],
    }),
    base("class-scout", "Scout", "rogue", {
      baseStats: {
        maxHp: 80,
        maxMp: 20,
        attack: 19,
        magic: 4,
        defence: 9,
        spirit: 9,
        speed: 15,
      },
      weapon: daggers,
      preferredRow: 1,
      proficiencies: ["dagger", "bow", "light"],
    }),
    base("class-apprentice", "Apprentice", "mage", {
      baseStats: {
        maxHp: 75,
        maxMp: 55,
        attack: 7,
        magic: 20,
        defence: 7,
        spirit: 19,
        speed: 10,
      },
      weapon: staff,
      preferredRow: 2,
      proficiencies: ["staff", "focus", "robe"],
    }),
  ];
}

/** What sets a skill-less starter class apart from another. */
type ClassShape = Pick<
  Archetype,
  "baseStats" | "weapon" | "preferredRow" | "proficiencies"
> & { comesFrom?: string[] };

/** A class with no skills or traits that no game uses yet. */
function skillless(
  id: string,
  name: string,
  portrait: string,
  shape: ClassShape,
): Archetype {
  return {
    id,
    name,
    kind: "class",
    portrait,
    skills: [],
    traits: [],
    ...shape,
    weapon: { ...structuredClone(shape.weapon), id: `${id}-weapon` },
  };
}

/** A starter weapon under another name. */
const renamed = (weapon: Archetype["weapon"], name: string) => ({
  ...weapon,
  name,
});

/**
 * The class graph's second level (see docs/progression.md, section 6):
 * one class per broad role, each coming from its base. Like the bases these
 * have no skills yet and no game uses them yet; the level's Fighter,
 * Archer, Mage and Healer are the starter classes (classes.ts).
 */
function secondClasses(): Archetype[] {
  const from =
    (base: string) =>
    (id: string, name: string, portrait: string, shape: ClassShape) =>
      skillless(id, name, portrait, { ...shape, comesFrom: [base] });
  const squire = from("class-squire");
  const scout = from("class-scout");
  const apprentice = from("class-apprentice");
  return [
    // Squire: the front line.
    squire("class-warrior", "Warrior", "knight", {
      baseStats: {
        maxHp: 130,
        maxMp: 14,
        attack: 16,
        magic: 4,
        defence: 24,
        spirit: 12,
        speed: 8,
      },
      weapon: sword,
      preferredRow: 0,
      proficiencies: ["blade", "polearm", "heavy"],
    }),
    squire("class-spearman", "Spearman", "lancer", {
      baseStats: {
        maxHp: 105,
        maxMp: 16,
        attack: 20,
        magic: 4,
        defence: 14,
        spirit: 8,
        speed: 11,
      },
      weapon: spear,
      preferredRow: 0,
      proficiencies: ["polearm", "heavy", "light"],
    }),
    // Scout: speed and reach.
    scout("class-thief", "Thief", "rogue", {
      baseStats: {
        maxHp: 78,
        maxMp: 20,
        attack: 18,
        magic: 4,
        defence: 8,
        spirit: 9,
        speed: 17,
      },
      weapon: daggers,
      preferredRow: 1,
      proficiencies: ["dagger", "light"],
    }),
    scout("class-duelist", "Duelist", "rogue", {
      baseStats: {
        maxHp: 90,
        maxMp: 16,
        attack: 21,
        magic: 4,
        defence: 11,
        spirit: 8,
        speed: 16,
      },
      weapon: renamed(sword, "Rapier"),
      preferredRow: 0,
      proficiencies: ["blade", "dagger", "light"],
    }),
    scout("class-hunter", "Hunter", "wolf", {
      baseStats: {
        maxHp: 92,
        maxMp: 24,
        attack: 16,
        magic: 8,
        defence: 11,
        spirit: 12,
        speed: 12,
      },
      weapon: daggers,
      preferredRow: 1,
      proficiencies: ["dagger", "bow", "light"],
    }),
    // Apprentice: magic, to hurt, heal, bend or call.
    apprentice("class-enchanter", "Enchanter", "sage", {
      baseStats: {
        maxHp: 75,
        maxMp: 55,
        attack: 7,
        magic: 17,
        defence: 8,
        spirit: 19,
        speed: 12,
      },
      weapon: tome,
      preferredRow: 2,
      proficiencies: ["staff", "focus", "robe"],
    }),
    apprentice("class-summoner", "Summoner", "warlock", {
      baseStats: {
        maxHp: 78,
        maxMp: 50,
        attack: 6,
        magic: 20,
        defence: 7,
        spirit: 16,
        speed: 10,
      },
      weapon: grimoire,
      preferredRow: 2,
      proficiencies: ["staff", "focus", "robe"],
    }),
  ];
}

/**
 * Third-level classes placed in the class graph but not designed yet
 * (docs/design.md, "Class graph"): like the bases they have no skills
 * yet and no game uses them yet. Each gets its skills in its own pass.
 */
function thirdPlaceholders(): Archetype[] {
  const placed =
    (...comesFrom: string[]) =>
    (id: string, name: string, portrait: string, shape: ClassShape) =>
      skillless(id, name, portrait, { ...shape, comesFrom });
  return [
    placed("class-warrior", "class-fighter")(
      "class-berserker",
      "Berserker",
      "fighter",
      {
        baseStats: {
          maxHp: 125,
          maxMp: 12,
          attack: 24,
          magic: 4,
          defence: 12,
          spirit: 8,
          speed: 11,
        },
        weapon: { ...sword, name: "Great Axe", damageType: "chop" },
        preferredRow: 0,
        proficiencies: ["blade", "heavy", "light"],
      },
    ),
    placed("class-warrior", "class-mage")(
      "class-frostguard",
      "Frostguard",
      "knight",
      {
        baseStats: {
          maxHp: 135,
          maxMp: 30,
          attack: 15,
          magic: 12,
          defence: 22,
          spirit: 14,
          speed: 8,
        },
        weapon: { ...sword, name: "Frost Blade", damageType: "cold" },
        preferredRow: 0,
        proficiencies: ["blade", "heavy"],
      },
    ),
    placed("class-spearman", "class-duelist")(
      "class-dragoon",
      "Dragoon",
      "lancer",
      {
        baseStats: {
          maxHp: 110,
          maxMp: 16,
          attack: 22,
          magic: 4,
          defence: 14,
          spirit: 9,
          speed: 14,
        },
        weapon: renamed(spear, "Dragon Lance"),
        preferredRow: 0,
        proficiencies: ["polearm", "heavy", "light"],
      },
    ),
    placed("class-warrior", "class-duelist")("class-monk", "Monk", "fighter", {
      baseStats: {
        maxHp: 105,
        maxMp: 20,
        attack: 20,
        magic: 6,
        defence: 13,
        spirit: 13,
        speed: 15,
      },
      weapon: { ...sword, name: "Fists", damageType: "blunt" },
      preferredRow: 0,
      proficiencies: ["light"],
    }),
    placed("class-thief", "class-duelist")(
      "class-assassin",
      "Assassin",
      "rogue",
      {
        baseStats: {
          maxHp: 80,
          maxMp: 20,
          attack: 22,
          magic: 4,
          defence: 8,
          spirit: 8,
          speed: 18,
        },
        weapon: { ...daggers, name: "Venom Daggers", damageType: "poison" },
        preferredRow: 1,
        proficiencies: ["dagger", "light"],
      },
    ),
    placed("class-mage")("class-elementalist", "Elementalist", "mage", {
      baseStats: {
        maxHp: 76,
        maxMp: 55,
        attack: 6,
        magic: 21,
        defence: 7,
        spirit: 17,
        speed: 10,
      },
      weapon: { ...staff, name: "Elemental Staff", damageType: "fire" },
      preferredRow: 2,
      proficiencies: ["staff", "focus", "robe"],
    }),
    placed("class-duelist", "class-enchanter")("class-bard", "Bard", "sage", {
      baseStats: {
        maxHp: 85,
        maxMp: 40,
        attack: 12,
        magic: 15,
        defence: 9,
        spirit: 15,
        speed: 14,
      },
      weapon: renamed(tome, "Lute"),
      preferredRow: 1,
      proficiencies: ["blade", "focus", "light"],
    }),
    placed("class-thief", "class-healer")(
      "class-alchemist",
      "Alchemist",
      "healer",
      {
        baseStats: {
          maxHp: 82,
          maxMp: 40,
          attack: 12,
          magic: 16,
          defence: 9,
          spirit: 14,
          speed: 13,
        },
        weapon: { ...bow, name: "Acid Flasks", damageType: "acid" },
        preferredRow: 1,
        proficiencies: ["dagger", "focus", "light"],
      },
    ),
    placed("class-thief", "class-archer")(
      "class-trapper",
      "Trapper",
      "archer",
      {
        baseStats: {
          maxHp: 84,
          maxMp: 22,
          attack: 19,
          magic: 4,
          defence: 10,
          spirit: 9,
          speed: 15,
        },
        weapon: renamed(bow, "Hunting Bow"),
        preferredRow: 1,
        proficiencies: ["dagger", "bow", "light"],
      },
    ),
  ];
}
