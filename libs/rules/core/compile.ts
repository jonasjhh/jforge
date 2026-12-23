import {
  OFF_HAND_POWER,
  ONE_HANDED_POWER,
  type Creature,
  type Skill,
  type Stats,
  type Weapon,
} from "./format";
import { applyBonuses, equippedGear, handsFor, wornGear } from "./gear";
import {
  ARMOUR_KINDS,
  type Archetype,
  type Character,
  type Library,
} from "./types";

// Turns content into creatures, what every game builds its units from.
// Gear is worked into plain stats here, so no game needs to know about it. The content knows
// no levels: a game that has them passes the stats a character has before
// gear.

export function archetypeOf(
  library: Library,
  character: Character,
): Archetype | undefined {
  return library.archetypes.find((a) => a.id === character.archetypeId);
}

/**
 * A character's stats before gear (`base`, its archetype's own unless
 * given) and with its gear on.
 */
export function characterStats(
  library: Library,
  character: Character,
  base?: Stats,
): { base: Stats; total: Stats } | null {
  const archetype = archetypeOf(library, character);
  if (!archetype) return null;
  const before = base ?? archetype.baseStats;
  const bonuses = equippedGear(library, character).flatMap((g) => g.bonuses);
  return { base: before, total: applyBonuses(before, bonuses) };
}

/** The defence a character's armour adds; undefined with no armour on. */
function armourOf(library: Library, character: Character): number | undefined {
  const worn = equippedGear(library, character).filter((g) =>
    ARMOUR_KINDS.some((kind) => kind === g.slot),
  );
  if (worn.length === 0) return undefined;
  return worn
    .flatMap((g) => g.bonuses)
    .filter((b) => b.stat === "defence" && b.op === "add")
    .reduce((sum, b) => sum + Math.max(0, b.value), 0);
}

/**
 * How deep summons are compiled: a creature's own summons are compiled one
 * step less, and below that keep the creature they were saved with, so a
 * type that summons itself still compiles.
 */
export const SUMMON_DEPTH = 2;

/** The skills an archetype has, leaving out any no longer in the library. */
export function archetypeSkills(
  library: Library,
  archetype: Archetype,
  depth = SUMMON_DEPTH,
): Skill[] {
  return archetype.skills.flatMap((id) => {
    const skill = library.skills.find((s) => s.id === id);
    return skill ? [compileSkill(library, skill, depth)] : [];
  });
}

/**
 * The creature a summon is, as a skill puts it in: its own stats and
 * weapon, no gear. Null if the summon is gone.
 */
export function creatureOf(
  library: Library,
  archetypeId: string,
  depth = SUMMON_DEPTH,
): Creature | null {
  const archetype = library.archetypes.find((a) => a.id === archetypeId);
  if (!archetype) return null;
  return {
    id: archetype.id,
    name: archetype.name,
    stats: { ...archetype.baseStats },
    weapon: structuredClone(archetype.weapon),
    skills: archetypeSkills(library, archetype, depth - 1),
    traits: [...archetype.traits],
    ...(archetype.resistances
      ? { resistances: { ...archetype.resistances } }
      : {}),
    preferredRow: archetype.preferredRow,
    portrait: archetype.portrait,
    ...(archetype.obstacle ? { obstacle: true } : {}),
  };
}

/**
 * `skill` with its summon's creature made again from the summon it
 * names, so changes to the type reach the skill. Otherwise, or
 * when the type is gone, it is the skill as saved.
 */
export function compileSkill(
  library: Library,
  skill: Skill,
  depth = SUMMON_DEPTH,
): Skill {
  const { effect } = skill;
  if (effect.type !== "summon" || !effect.source || depth <= 0) return skill;
  const creature = creatureOf(library, effect.source.archetypeId, depth);
  return creature ? { ...skill, effect: { ...effect, creature } } : skill;
}

/** What a character holds: its weapon, a second one, a shield's block. */
export interface Hands {
  weapon: Weapon;
  offHand?: Weapon;
  block?: number;
}

/**
 * What a character holds. The main hand's weapon hits at full damage when
 * it takes both hands, at ONE_HANDED_POWER when it takes one; a weapon in
 * the off hand at OFF_HAND_POWER, and a shield there blocks. With the main
 * hand empty, the archetype's own weapon, at full damage, alone.
 */
export function characterHands(
  library: Library,
  archetype: Archetype,
  character: Character,
): Hands {
  const worn = wornGear(library, character);
  const main = worn.weapon;
  if (!main?.weapon) {
    // Its own weapons: one as its whole kit, or two as both hands.
    const own = archetype.offHand;
    return own
      ? {
          weapon: { ...archetype.weapon, power: ONE_HANDED_POWER },
          offHand: { ...own, power: OFF_HAND_POWER },
        }
      : { weapon: archetype.weapon };
  }
  const oneHanded = handsFor(archetype, main) === 1;
  const off = worn.offHand;
  return {
    weapon: oneHanded
      ? { ...main.weapon, power: ONE_HANDED_POWER }
      : main.weapon,
    ...(off?.weapon
      ? { offHand: { ...off.weapon, power: OFF_HAND_POWER } }
      : {}),
    ...(off?.block ? { block: off.block } : {}),
  };
}

/** The weapon a character attacks with (see characterHands). */
export function characterWeapon(
  library: Library,
  archetype: Archetype,
  character: Character,
): Weapon {
  return characterHands(library, archetype, character).weapon;
}

/**
 * The creature a character is, from `base` stats before gear (its
 * archetype's own unless given); null if its archetype is gone. How it
 * picks targets and how dangerous it counts are each game's to add.
 */
export function toCreature(
  library: Library,
  character: Character,
  base?: Stats,
): Creature | null {
  const archetype = archetypeOf(library, character);
  const stats = characterStats(library, character, base);
  if (!archetype || !stats) return null;
  const armour = armourOf(library, character);
  return {
    id: `char-${character.id}`,
    name: character.name,
    stats: stats.total,
    ...characterHands(library, archetype, character),
    ...(armour !== undefined ? { armour } : {}),
    skills: archetypeSkills(library, archetype),
    traits: [...archetype.traits],
    ...(archetype.resistances
      ? { resistances: { ...archetype.resistances } }
      : {}),
    preferredRow: archetype.preferredRow,
    portrait: archetype.portrait,
  };
}

/** A library's characters as creatures: the party and the monster pool. */
export interface Roster {
  party: Creature[];
  monsters: Creature[];
}

/**
 * A library as one roster: characters of a class form the party,
 * characters of an enemy type the monster pool. Summons are neither: a
 * skill puts them in.
 */
export function compileRoster(library: Library): Roster {
  const roster: Roster = { party: [], monsters: [] };
  for (const character of library.characters) {
    const archetype = archetypeOf(library, character);
    const def = toCreature(library, character);
    if (!archetype || !def || archetype.kind === "summon") continue;
    (archetype.kind === "class" ? roster.party : roster.monsters).push(def);
  }
  return roster;
}
