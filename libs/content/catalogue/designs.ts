import * as content from "./starter";
import { ELDRITCH_KNIGHT_SKILLS, eldritchKnight } from "./eldritchKnight";
import { SPELLBLADE_SKILLS, spellblade } from "./spellblade";
import { RANGER_SKILLS, falconSummon, ranger } from "./ranger";
import { NECROMANCER_SKILLS, necromancer, skeletonSummon } from "./necromancer";
import { DRUID_SKILLS, druid } from "./druid";
import { STORMCALLER_SKILLS, stormcaller } from "./stormcaller";
import { CLERIC_SKILLS, cleric } from "./cleric";
import { BERSERKER_SKILLS, berserker } from "./berserker";
import { ASSASSIN_SKILLS, assassin } from "./assassin";
import { FROSTGUARD_SKILLS, frostguard } from "./frostguard";
import { MONK_SKILLS, monk } from "./monk";
import { ELEMENTALIST_SKILLS, elementalist } from "./elementalist";
import { DRAGOON_SKILLS, dragoon } from "./dragoon";
import { BASE_CLASS_SKILLS, BASE_SKILLS } from "./bases";
import { WARRIOR_SKILLS } from "./warrior";
import { SPEARMAN_SKILLS } from "./spearman";
import { DUELIST_SKILLS } from "./duelist";
import {
  LIBRARY_VERSION,
  type Archetype,
  type Library,
} from "@jforge/rules/core";

const {
  bow,
  cleave,
  daggers,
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
 * Stormcaller, the Cleric, the Berserker, the Assassin, the Frostguard,
 * the Monk, the Elementalist and the Dragoon).
 */
export function designs(): Library {
  return {
    version: LIBRARY_VERSION,
    skills: [
      cleave,
      firebolt,
      heal,
      ...ELDRITCH_KNIGHT_SKILLS,
      ...SPELLBLADE_SKILLS,
      ...RANGER_SKILLS,
      ...NECROMANCER_SKILLS,
      ...DRUID_SKILLS,
      ...STORMCALLER_SKILLS,
      ...CLERIC_SKILLS,
      ...BERSERKER_SKILLS,
      ...ASSASSIN_SKILLS,
      ...FROSTGUARD_SKILLS,
      ...MONK_SKILLS,
      ...ELEMENTALIST_SKILLS,
      ...DRAGOON_SKILLS,
      ...BASE_SKILLS,
      ...WARRIOR_SKILLS,
      ...SPEARMAN_SKILLS,
      ...DUELIST_SKILLS,
    ].map((s) => structuredClone(s)),
    gear: [
      {
        id: "weapon-sword",
        name: "Iron Sword",
        slot: "weapon",
        category: "sword",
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
        slot: "body",
        category: "mail",
        bonuses: [
          { stat: "defence", op: "add", value: 5 },
          { stat: "speed", op: "mul", value: 0.95 },
        ],
      },
      {
        id: "armour-robe",
        name: "Silk Robe",
        slot: "body",
        category: "cloth",
        bonuses: [
          { stat: "spirit", op: "add", value: 3 },
          { stat: "maxMp", op: "add", value: 8 },
        ],
      },
      {
        id: "accessory-ring",
        name: "Swift Ring",
        slot: "ring",
        bonuses: [{ stat: "speed", op: "mul", value: 1.08 }],
      },
    ],
    archetypes: [
      {
        id: "enemy-goblin",
        name: "Goblin",
        kind: "enemy",
        portrait: "goblin",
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
      ...skilllessThirdClasses(),
      eldritchKnight(),
      spellblade(),
      ranger(),
      falconSummon(),
      necromancer(),
      skeletonSummon(),
      druid(),
      stormcaller(),
      cleric(),
      berserker(),
      assassin(),
      frostguard(),
      monk(),
      elementalist(),
      dragoon(),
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
 * strength, agility and magic, where every path starts. Each has two plain
 * skills (bases.ts) and jrpg uses them; their stats are close to the starter
 * Fighter, Rogue, and Mage and Healer.
 */
function baseClasses(): Archetype[] {
  const base = (
    id: string,
    name: string,
    portrait: string,
    rest: ClassShape,
  ): Archetype => ({
    ...skillless(id, name, portrait, rest),
    skills: (BASE_CLASS_SKILLS[id] ?? []).map((s) => s.id),
  });
  return [
    base("class-squire", "Squire", "squire", {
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
      proficiencies: ["sword", "axe", "mace", "shield", "leather"],
    }),
    base("class-scout", "Scout", "scout", {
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
      proficiencies: ["dagger", "sword", "bow", "leather"],
    }),
    base("class-apprentice", "Apprentice", "apprentice", {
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
      proficiencies: ["staff", "wand", "focus", "cloth"],
    }),
  ];
}

/** What sets a skill-less starter class apart from another. */
type ClassShape = Pick<
  Archetype,
  "baseStats" | "weapon" | "preferredRow" | "proficiencies" | "passives"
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

/**
 * The class graph's second level (see docs/progression.md, section 6):
 * one class per broad role, each coming from its base. The Warrior, the
 * Spearman and the Duelist have their skills (warrior.ts, spearman.ts,
 * duelist.ts); the Enchanter and the Summoner have none yet and no game
 * uses them yet.
 * The level's Fighter, Archer, Mage and Healer are the starter classes
 * (classes.ts).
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
    {
      ...squire("class-warrior", "Warrior", "warrior", {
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
        proficiencies: ["sword", "axe", "mace", "shield", "plate"],
      }),
      skills: WARRIOR_SKILLS.map((s) => s.id),
    },
    {
      ...squire("class-spearman", "Spearman", "spearman", {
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
        proficiencies: ["spear", "halberd", "mail"],
      }),
      skills: SPEARMAN_SKILLS.map((s) => s.id),
    },
    // Scout: speed and reach (the Archer is a starter class).
    {
      ...scout("class-duelist", "Duelist", "duelist", {
        baseStats: {
          maxHp: 90,
          maxMp: 16,
          attack: 21,
          magic: 4,
          defence: 11,
          spirit: 8,
          speed: 16,
        },
        weapon: sword,
        preferredRow: 0,
        proficiencies: ["sword", "leather"],
      }),
      skills: DUELIST_SKILLS.map((s) => s.id),
    },
    // Apprentice: magic, to hurt, heal, bend or call.
    apprentice("class-enchanter", "Enchanter", "enchanter", {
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
      proficiencies: ["staff", "wand", "focus", "cloth"],
    }),
    apprentice("class-summoner", "Summoner", "summoner", {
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
      proficiencies: ["staff", "wand", "focus", "cloth"],
    }),
  ];
}

/**
 * Third-level classes with no skills yet, which no game uses yet: the
 * Thief (from the Duelist) and the Hunter (from the Archer).
 */
function skilllessThirdClasses(): Archetype[] {
  return [
    skillless("class-thief", "Thief", "thief", {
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
      proficiencies: ["dagger", "sword", "leather"],
      passives: ["dualWield"],
      comesFrom: ["class-duelist"],
    }),
    skillless("class-hunter", "Hunter", "hunter", {
      baseStats: {
        maxHp: 92,
        maxMp: 24,
        attack: 16,
        magic: 8,
        defence: 11,
        spirit: 12,
        speed: 12,
      },
      weapon: bow,
      preferredRow: 1,
      proficiencies: ["bow", "crossbow", "spear", "axe", "dagger", "leather"],
      comesFrom: ["class-archer"],
    }),
  ];
}
