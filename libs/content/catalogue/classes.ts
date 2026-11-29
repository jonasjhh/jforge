import * as content from "./starter";
import {
  canUse,
  type Archetype,
  type Creature,
  type Character,
  type Gear,
  type GearCategory,
  type Library,
  type Skill,
} from "@jforge/rules/core";

// The twelve starter classes (starter/) and their summons in the
// catalogue, so every one of them can be geared and used by the games like
// any other class, each class with a hero of it in basic gear. Four of
// them (Fighter, Archer, Mage, Healer) are also the class graph's second
// level, coming from its base classes (designs.ts).

export const starterClassId = (id: string) => `class-${id}`;
export const starterHeroId = (id: string) => `hero-${id}`;
export const starterWeaponId = (id: string) => `weapon-${id}`;
export const starterSummonId = (id: string) => `summon-${id}`;

/** The starter classes' summoned creatures, kept as summons. */
export const STARTER_SUMMONS: Creature[] = [content.imp, content.boulder];

/** A hero of each starter class, by starter type id. */
export const STARTER_HEROES: Record<string, string> = {
  archer: "Brann",
  healer: "Isolde",
  rogue: "Vex",
  lancer: "Tamsin",
  chronomancer: "Orrin",
  paladin: "Hale",
  geomancer: "Wren",
  fighter: "Cade",
  warlock: "Sable",
  mage: "Lucan",
  knight: "Aldric",
  sage: "Mira",
};

/**
 * A hero of each base, designed second-level and third-level class of the
 * class graph, by class id.
 */
export const CLASS_HEROES: Record<string, string> = {
  "class-squire": "Gareth",
  "class-scout": "Linnet",
  "class-apprentice": "Pip",
  "class-warrior": "Ulric",
  "class-spearman": "Corwin",
  "class-eldritch-knight": "Thorne",
  "class-spellblade": "Selka",
  "class-ranger": "Rook",
  "class-necromancer": "Morwen",
  "class-druid": "Elowen",
  "class-stormcaller": "Tavish",
  "class-cleric": "Seraphine",
  "class-berserker": "Grimm",
  "class-assassin": "Nyx",
  "class-frostguard": "Halvard",
  "class-monk": "Jun",
  "class-elementalist": "Ember",
  "class-dragoon": "Draven",
};

/**
 * What each starter class can use. Fighters and lancers take blades and
 * polearms and any armour but robes; archers and rogues bows and daggers
 * in light armour; casters staves and foci in robes, some also in light
 * armour. Each class's own weapon is among its categories.
 */
export const STARTER_PROFICIENCIES: Record<string, GearCategory[]> = {
  fighter: ["blade", "polearm", "heavy", "light"],
  lancer: ["polearm", "blade", "heavy", "light"],
  paladin: ["blade", "heavy", "light"],
  archer: ["bow", "dagger", "light"],
  rogue: ["dagger", "bow", "light"],
  mage: ["staff", "focus", "robe"],
  healer: ["staff", "robe", "light"],
  chronomancer: ["focus", "staff", "robe"],
  warlock: ["focus", "dagger", "robe", "light"],
  geomancer: ["staff", "focus", "robe", "light"],
  knight: ["polearm", "blade", "heavy", "light"],
  sage: ["focus", "staff", "robe"],
};

/** The category of each starter class's own weapon, by starter type id. */
const STARTER_WEAPON_CATEGORY: Record<string, GearCategory> = {
  fighter: "blade",
  lancer: "polearm",
  paladin: "blade",
  archer: "bow",
  rogue: "dagger",
  mage: "staff",
  healer: "staff",
  chronomancer: "focus",
  warlock: "focus",
  geomancer: "staff",
  knight: "polearm",
  sage: "focus",
};

/** What a basic weapon adds to its class's best of these. */
const BASIC_WEAPON_BONUS = 3;
const WEAPON_STATS = ["attack", "magic", "spirit"] as const;

/** Basic armour: a jerkin, or a robe for casters. */
export const BASIC_ARMOUR: Gear[] = [
  {
    id: "armour-travellers-jerkin",
    name: "Traveller's Jerkin",
    slot: "armour",
    category: "light",
    bonuses: [
      { stat: "defence", op: "add", value: 3 },
      { stat: "maxHp", op: "add", value: 8 },
    ],
  },
  {
    id: "armour-travellers-mail",
    name: "Traveller's Mail",
    slot: "armour",
    category: "heavy",
    bonuses: [
      { stat: "defence", op: "add", value: 5 },
      { stat: "maxHp", op: "add", value: 8 },
    ],
  },
  {
    id: "armour-travellers-robe",
    name: "Traveller's Robe",
    slot: "armour",
    category: "robe",
    bonuses: [
      { stat: "spirit", op: "add", value: 3 },
      { stat: "maxMp", op: "add", value: 10 },
    ],
  },
];

/**
 * The classes each starter class comes from in the class graph
 * (docs/progression.md, section 6): the Fighter, Archer, Mage and Healer
 * are on its second level, the rest on its third.
 */
const STARTER_COMES_FROM: Record<string, string[]> = {
  fighter: ["class-squire"],
  archer: ["class-scout"],
  mage: ["class-apprentice"],
  healer: ["class-apprentice"],
  lancer: ["class-spearman"],
  knight: ["class-warrior", "class-spearman"],
  paladin: ["class-warrior", "class-healer"],
  rogue: ["class-thief"],
  sage: ["class-enchanter"],
  chronomancer: ["class-mage", "class-enchanter"],
  warlock: ["class-mage", "class-summoner"],
  geomancer: ["class-summoner", "class-hunter"],
};

/** A starter type as a class, with its starter stats. */
export function classFromStarter(def: Creature): Archetype {
  return {
    id: starterClassId(def.id),
    name: def.name,
    kind: "class",
    portrait: def.id,
    baseStats: { ...def.stats },
    weapon: structuredClone(def.weapon),
    ...(STARTER_PROFICIENCIES[def.id]
      ? { proficiencies: [...STARTER_PROFICIENCIES[def.id]!] }
      : {}),
    skills: (def.skills ?? []).map((skill) => skill.id),
    traits: [...(def.traits ?? [])],
    preferredRow: def.preferredRow ?? 0,
    ...(STARTER_COMES_FROM[def.id]
      ? { comesFrom: [...STARTER_COMES_FROM[def.id]!] }
      : {}),
  };
}

/** A starter class's own weapon as plain gear, adding to its best stat. */
export function basicWeapon(def: Creature): Gear {
  const stat = WEAPON_STATS.reduce((top, at) =>
    def.stats[at] > def.stats[top] ? at : top,
  );
  const id = starterWeaponId(def.id);
  const name = `${def.name}'s ${def.weapon.name}`;
  return {
    id,
    name,
    slot: "weapon",
    ...(STARTER_WEAPON_CATEGORY[def.id]
      ? { category: STARTER_WEAPON_CATEGORY[def.id] }
      : {}),
    bonuses: [{ stat, op: "add", value: BASIC_WEAPON_BONUS }],
    weapon: { ...structuredClone(def.weapon), id, name },
  };
}

/** Every piece of basic gear: each starter class's weapon, and the armour. */
export function basicGear(): Gear[] {
  return [...content.playerTypes.map(basicWeapon), ...BASIC_ARMOUR];
}

/**
 * `character` in basic gear, in the slots they have empty: their starter
 * class's own weapon, and a robe if their class's magic beats its attack;
 * if not, the heaviest basic armour the class can wear. Only gear
 * `library` has and the class can use is given.
 */
export function starterKit(library: Library, character: Character): Character {
  const type = library.archetypes.find((a) => a.id === character.archetypeId);
  if (!type || type.kind !== "class") return character;
  const caster = type.baseStats.magic > type.baseStats.attack;
  const armour = caster
    ? [
        "armour-travellers-robe",
        "armour-travellers-jerkin",
        "armour-travellers-mail",
      ]
    : [
        "armour-travellers-mail",
        "armour-travellers-jerkin",
        "armour-travellers-robe",
      ];
  const wanted = [
    content.playerTypes
      .filter((def) => starterClassId(def.id) === type.id)
      .map((def) => starterWeaponId(def.id))[0],
    ...armour,
  ];
  const gear = { ...character.gear };
  for (const id of wanted) {
    const piece = library.gear.find((g) => g.id === id);
    if (piece && gear[piece.slot] === undefined && canUse(type, piece)) {
      gear[piece.slot] = piece.id;
    }
  }
  return { ...character, gear };
}

/** A starter creature as a summon, with its starter stats. */
export function summonFromStarter(def: Creature): Archetype {
  return {
    ...classFromStarter(def),
    id: starterSummonId(def.id),
    kind: "summon",
    ...(def.obstacle ? { obstacle: true } : {}),
  };
}

/**
 * `skill` with its summon pointing at the summon the catalogue keeps
 * for its creature, if it is a starter one, so it compiles from that type.
 */
export function withCreatureSource(skill: Skill): Skill {
  const { effect } = skill;
  if (effect.type !== "summon" || effect.source) return skill;
  if (!STARTER_SUMMONS.some((c) => c.id === effect.creature.id)) return skill;
  return {
    ...skill,
    effect: {
      ...effect,
      source: { archetypeId: starterSummonId(effect.creature.id) },
    },
  };
}

/**
 * `library` with a hero of each class in CLASS_HEROES it has, in basic
 * armour (`hero-<class>`). Heroes it already has are kept as they are.
 */
export function withClassHeroes(library: Library): Library {
  const people = new Set(library.characters.map((c) => c.id));
  const heroes = Object.entries(CLASS_HEROES)
    .map(([archetypeId, name]) => ({
      id: starterHeroId(archetypeId.replace(/^class-/, "")),
      name,
      archetypeId,
      gear: {},
    }))
    .filter(
      (hero) =>
        !people.has(hero.id) &&
        library.archetypes.some((a) => a.id === hero.archetypeId),
    );
  if (heroes.length === 0) return library;
  return {
    ...library,
    characters: [
      ...library.characters,
      ...heroes.map((hero) => starterKit(library, hero)),
    ],
  };
}

/** Every starter class, in the starter order. */
export function starterClasses(): Archetype[] {
  return content.playerTypes.map(classFromStarter);
}

/**
 * `library` with every starter class, the skills they learn, the basic gear
 * and a hero of each class wearing it. What the library already has under
 * the same id is kept as it is.
 */
export function withStarterClasses(library: Library): Library {
  const types = new Set(library.archetypes.map((a) => a.id));
  const skills = new Set(library.skills.map((s) => s.id));
  const gearIds = new Set(library.gear.map((g) => g.id));
  const people = new Set(library.characters.map((c) => c.id));
  const missing = [
    ...starterClasses(),
    ...STARTER_SUMMONS.map(summonFromStarter),
  ].filter((a) => !types.has(a.id));
  const learned = [...content.playerTypes, ...STARTER_SUMMONS]
    .flatMap((def) => def.skills ?? [])
    .filter((s) => !skills.has(s.id) && skills.add(s.id));
  const gear = basicGear().filter((g) => !gearIds.has(g.id));
  const heroes = content.playerTypes.filter(
    (def) => STARTER_HEROES[def.id] && !people.has(starterHeroId(def.id)),
  );
  if (
    missing.length === 0 &&
    learned.length === 0 &&
    gear.length === 0 &&
    heroes.length === 0
  ) {
    return library;
  }
  const added: Library = {
    ...library,
    skills: [
      ...library.skills,
      ...learned.map((s) => withCreatureSource(structuredClone(s))),
    ],
    gear: [...library.gear, ...gear],
    archetypes: [...library.archetypes, ...missing],
  };
  return {
    ...added,
    characters: [
      ...library.characters,
      ...heroes.map((def) =>
        starterKit(added, {
          id: starterHeroId(def.id),
          name: STARTER_HEROES[def.id]!,
          archetypeId: starterClassId(def.id),
          gear: {},
        }),
      ),
    ],
  };
}
