import * as content from "./starter";
import { designs } from "./designs";
import {
  MELEE_WEAPONS,
  canUse,
  fitsSlot,
  type Archetype,
  type Creature,
  type Character,
  type Gear,
  type GearCategory,
  type GearSlot,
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
  phalanx: "Aldric",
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
  "class-duelist": "Valen",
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
 * What each starter class can use. Fighters take the big blades and axes,
 * lancers spears and halberds, the phalanx a spear and a shield, the
 * paladin a sword or mace and a shield, archers and rogues bows and
 * daggers. Each names its heaviest armour class: plate for the fighter
 * and paladin, mail for the lancer and phalanx, leather for archers, rogues
 * and some casters, cloth for the rest. Each class's own weapon is among
 * its categories.
 */
export const STARTER_PROFICIENCIES: Record<string, GearCategory[]> = {
  fighter: ["greatsword", "greataxe", "maul", "sword", "axe", "plate"],
  lancer: ["spear", "halberd", "sword", "mail"],
  paladin: ["sword", "mace", "shield", "plate"],
  archer: ["bow", "crossbow", "dagger", "leather"],
  rogue: ["dagger", "sword", "leather"],
  mage: ["staff", "wand", "focus", "cloth"],
  healer: ["staff", "leather"],
  chronomancer: ["staff", "wand", "focus", "cloth"],
  warlock: ["staff", "wand", "focus", "dagger", "leather"],
  geomancer: ["staff", "wand", "focus", "leather"],
  phalanx: [...MELEE_WEAPONS, "shield", "mail"],
  sage: ["staff", "wand", "focus", "cloth"],
};

/** What each starter class can do with its hands (see PASSIVES). */
const STARTER_PASSIVES: Record<string, Archetype["passives"]> = {
  rogue: ["dualWield"],
  phalanx: ["strong"],
};

/**
 * What a class sets out with: its own weapon as basic gear of `weapon`'s
 * category (named `name` if given), and a basic off-hand piece. A class
 * without a kit sets out with armour only.
 */
export interface ClassKit {
  weapon: GearCategory;
  name?: string;
  offHand?: string;
}

/**
 * A basic shield's block chance: worth about 0.75 of a one-handed hit,
 * against physical hits. Better shields block more.
 */
export const SHIELD_BLOCK = 0.43;

const BUCKLER = "offhand-travellers-buckler";
const FOCUS = "offhand-travellers-focus";
const DAGGER = "weapon-travellers-dagger";

/** Each class's kit, by class id. */
export const CLASS_KITS: Record<string, ClassKit> = {
  "class-squire": { weapon: "sword", offHand: BUCKLER },
  "class-scout": { weapon: "dagger" },
  "class-apprentice": { weapon: "staff" },
  "class-warrior": { weapon: "sword", offHand: BUCKLER },
  "class-fighter": { weapon: "greatsword" },
  "class-spearman": { weapon: "spear" },
  "class-thief": { weapon: "dagger", offHand: DAGGER },
  "class-duelist": { weapon: "sword" },
  "class-archer": { weapon: "bow" },
  "class-hunter": { weapon: "bow" },
  "class-mage": { weapon: "staff" },
  "class-healer": { weapon: "staff" },
  "class-enchanter": {
    weapon: "wand",
    name: "Enchanter's Wand",
    offHand: FOCUS,
  },
  "class-summoner": { weapon: "wand", name: "Summoner's Wand", offHand: FOCUS },
  "class-lancer": { weapon: "spear" },
  "class-phalanx": { weapon: "spear", offHand: BUCKLER },
  "class-paladin": { weapon: "sword", offHand: BUCKLER },
  "class-rogue": { weapon: "dagger", offHand: DAGGER },
  "class-assassin": { weapon: "dagger", offHand: DAGGER },
  "class-spellblade": { weapon: "sword", offHand: DAGGER },
  "class-berserker": { weapon: "greataxe" },
  "class-eldritch-knight": { weapon: "greatsword" },
  "class-frostguard": { weapon: "sword", offHand: BUCKLER },
  "class-dragoon": { weapon: "spear" },
  "class-ranger": { weapon: "bow" },
  "class-druid": { weapon: "staff" },
  "class-geomancer": { weapon: "staff" },
  "class-sage": { weapon: "wand", name: "Sage's Wand", offHand: FOCUS },
  "class-chronomancer": {
    weapon: "wand",
    name: "Chronomancer's Wand",
    offHand: FOCUS,
  },
  "class-warlock": { weapon: "wand", name: "Warlock's Wand", offHand: FOCUS },
  "class-necromancer": { weapon: "staff" },
  "class-stormcaller": { weapon: "staff" },
  "class-elementalist": { weapon: "staff" },
  "class-cleric": { weapon: "staff" },
};

/** What a basic weapon adds to its class's best of these. */
const BASIC_WEAPON_BONUS = 3;
const WEAPON_STATS = ["attack", "magic", "spirit"] as const;

/**
 * The basic off-hand pieces: a buckler, a focus, and a plain dagger for a
 * second hand that wields one.
 */
export const BASIC_OFF_HAND: Gear[] = [
  {
    id: BUCKLER,
    name: "Traveller's Buckler",
    slot: "offHand",
    category: "shield",
    block: SHIELD_BLOCK,
    bonuses: [],
  },
  {
    id: FOCUS,
    name: "Traveller's Focus",
    slot: "offHand",
    category: "focus",
    bonuses: [{ stat: "magic", op: "add", value: 2 }],
  },
  {
    id: DAGGER,
    name: "Traveller's Dagger",
    slot: "weapon",
    category: "dagger",
    bonuses: [{ stat: "attack", op: "add", value: 1 }],
    weapon: { ...structuredClone(content.daggers), id: DAGGER, name: "Dagger" },
  },
];

/** Basic armour, for the body: a robe, a jerkin or mail. */
export const BASIC_ARMOUR: Gear[] = [
  {
    id: "armour-travellers-jerkin",
    name: "Traveller's Jerkin",
    slot: "body",
    category: "leather",
    bonuses: [
      { stat: "defence", op: "add", value: 3 },
      { stat: "maxHp", op: "add", value: 8 },
    ],
  },
  {
    id: "armour-travellers-mail",
    name: "Traveller's Mail",
    slot: "body",
    category: "mail",
    bonuses: [
      { stat: "defence", op: "add", value: 5 },
      { stat: "maxHp", op: "add", value: 8 },
    ],
  },
  {
    id: "armour-travellers-robe",
    name: "Traveller's Robe",
    slot: "body",
    category: "cloth",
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
  phalanx: ["class-spearman"],
  paladin: ["class-warrior", "class-healer"],
  rogue: ["class-thief"],
  sage: ["class-enchanter"],
  chronomancer: ["class-mage", "class-enchanter"],
  warlock: ["class-mage", "class-summoner"],
  geomancer: ["class-summoner", "class-hunter"],
};

/** A starter type as a class, with its starter stats. */
export function classFromStarter(def: Creature): Archetype {
  const id = starterClassId(def.id);
  return {
    id,
    name: def.name,
    kind: "class",
    portrait: def.id,
    baseStats: { ...def.stats },
    weapon: structuredClone(def.weapon),
    ...(STARTER_PROFICIENCIES[def.id]
      ? { proficiencies: [...STARTER_PROFICIENCIES[def.id]!] }
      : {}),
    ...(STARTER_PASSIVES[def.id]
      ? { passives: [...STARTER_PASSIVES[def.id]!] }
      : {}),
    skills: (def.skills ?? []).map((skill) => skill.id),
    traits: [...(def.traits ?? [])],
    preferredRow: def.preferredRow ?? 0,
    ...(STARTER_COMES_FROM[def.id]
      ? { comesFrom: [...STARTER_COMES_FROM[def.id]!] }
      : {}),
  };
}

/** The id of a class's basic weapon: `weapon-<class id without class->`. */
export const basicWeaponId = (classId: string) =>
  `weapon-${classId.replace(/^class-/, "")}`;

/**
 * A class's own weapon as plain gear of its kit's category, adding to its
 * best stat. Null for a class without a kit.
 */
export function basicWeapon(type: Archetype): Gear | null {
  const kit = CLASS_KITS[type.id];
  if (!kit) return null;
  const stat = WEAPON_STATS.reduce((top, at) =>
    type.baseStats[at] > type.baseStats[top] ? at : top,
  );
  const id = basicWeaponId(type.id);
  const name = kit.name ?? `${type.name}'s ${type.weapon.name}`;
  return {
    id,
    name,
    slot: "weapon",
    category: kit.weapon,
    bonuses: [{ stat, op: "add", value: BASIC_WEAPON_BONUS }],
    weapon: { ...structuredClone(type.weapon), id, name },
  };
}

/** Every class with a kit: the starter classes and the designed ones. */
function kittedClasses(): Archetype[] {
  return [...starterClasses(), ...designs().archetypes].filter(
    (a) => a.kind === "class" && CLASS_KITS[a.id],
  );
}

/**
 * Every piece of basic gear: each class's weapon, the off-hand pieces and
 * the armour.
 */
export function basicGear(): Gear[] {
  return [
    ...kittedClasses().flatMap((type) => basicWeapon(type) ?? []),
    ...BASIC_OFF_HAND,
    ...BASIC_ARMOUR,
  ];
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
  const kit = CLASS_KITS[type.id];
  const wanted: [GearSlot, string][] = [
    ...(kit ? [["weapon", basicWeaponId(type.id)] as [GearSlot, string]] : []),
    ...(kit?.offHand ? [["offHand", kit.offHand] as [GearSlot, string]] : []),
    ...armour.map((id) => ["body", id] as [GearSlot, string]),
  ];
  const gear = { ...character.gear };
  for (const [slot, id] of wanted) {
    const piece = library.gear.find((g) => g.id === id);
    if (
      piece &&
      gear[slot] === undefined &&
      fitsSlot(type, piece, slot) &&
      canUse(type, piece)
    ) {
      gear[slot] = piece.id;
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
