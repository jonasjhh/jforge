import { STAT_NAMES, type Stats } from "./format";
import {
  ARMOUR_CLASSES,
  GEAR_SLOTS,
  SLOT_KINDS,
  TWO_HANDED,
  type Archetype,
  type Character,
  type Gear,
  type GearCategory,
  type GearSlot,
  type Library,
  type Passive,
  type StatBonus,
} from "./types";

/**
 * Stats with bonuses applied, the way melee applies modifiers: (base + the
 * sum of adds) x the product of multipliers, rounded. Never below 0, and
 * always at least 1 HP.
 */
export function applyBonuses(stats: Stats, bonuses: StatBonus[]): Stats {
  const result = {} as Stats;
  for (const stat of STAT_NAMES) {
    let add = 0;
    let mul = 1;
    for (const bonus of bonuses) {
      if (bonus.stat !== stat) continue;
      if (bonus.op === "add") add += bonus.value;
      else mul *= bonus.value;
    }
    const value = Math.max(0, Math.round((stats[stat] + add) * mul));
    result[stat] = stat === "maxHp" ? Math.max(1, value) : value;
  }
  return result;
}

const ARMOUR: readonly GearCategory[] = ARMOUR_CLASSES;

/**
 * Whether proficiency in `has` covers gear of `category`: its own, and for
 * an armour class every lighter one too (plate covers mail, leather and
 * cloth; leather covers cloth).
 */
function covers(has: GearCategory, category: GearCategory): boolean {
  const worn = ARMOUR.indexOf(has);
  return (
    has === category || (worn > 0 && ARMOUR.slice(0, worn).includes(category))
  );
}

/** Whether characters of `type` can use `gear`. */
export function canUse(type: Archetype | undefined, gear: Gear): boolean {
  const { category } = gear;
  return (
    category === undefined ||
    type?.proficiencies === undefined ||
    type.proficiencies.some((has) => covers(has, category))
  );
}

/** Whether `character` can use `gear`, by their class's proficiencies. */
export function canWear(
  library: Library,
  character: Character,
  gear: Gear,
): boolean {
  return canUse(
    library.archetypes.find((a) => a.id === character.archetypeId),
    gear,
  );
}

/** Whether characters of `type` have `passive`. */
export function hasPassive(
  type: Archetype | undefined,
  passive: Passive,
): boolean {
  return type?.passives?.includes(passive) ?? false;
}

/**
 * The hands a weapon takes in the hands of `type`: two for a two-handed
 * one (or one with no category), unless the class is Strong; one for the
 * rest.
 */
export function handsFor(type: Archetype | undefined, gear: Gear): 1 | 2 {
  const twoHanded =
    gear.category === undefined || TWO_HANDED.includes(gear.category);
  return twoHanded && !hasPassive(type, "strong") ? 2 : 1;
}

/**
 * Whether `gear` goes in `slot` for characters of `type`: a slot of its
 * kind, and for a Dual Wield class a one-handed weapon in the off hand too.
 */
export function fitsSlot(
  type: Archetype | undefined,
  gear: Gear,
  slot: GearSlot,
): boolean {
  if (SLOT_KINDS[slot] === gear.slot) return true;
  return (
    slot === "offHand" &&
    gear.slot === "weapon" &&
    hasPassive(type, "dualWield") &&
    handsFor(type, gear) === 1
  );
}

/**
 * Where `gear` goes on `character` unless a slot is chosen: the first
 * empty slot of its kind (a second ring goes on the other hand), or the
 * first one.
 */
export function openSlot(character: Character, gear: Gear): GearSlot {
  const slots = GEAR_SLOTS.filter((slot) => SLOT_KINDS[slot] === gear.slot);
  return slots.find((slot) => character.gear[slot] === undefined) ?? slots[0]!;
}

/** Puts `gear` in `slot` (see openSlot), replacing what was there. */
export function equip<C extends Character>(
  character: C,
  gear: Gear,
  slot: GearSlot = openSlot(character, gear),
): C {
  return { ...character, gear: { ...character.gear, [slot]: gear.id } };
}

/** Empties a slot. */
export function unequip<C extends Character>(character: C, slot: GearSlot): C {
  const gear = { ...character.gear };
  delete gear[slot];
  return { ...character, gear };
}

/**
 * The gear a character wears, by slot. A slot pointing at gear that no
 * longer exists, doesn't fit the slot or that their class cannot use
 * counts as empty, and so does the off hand while the main hand is empty
 * (the class's own weapon takes both) or holds a two-handed weapon.
 */
export function wornGear(
  library: Library,
  character: Character,
): Partial<Record<GearSlot, Gear>> {
  const type = library.archetypes.find((a) => a.id === character.archetypeId);
  const worn: Partial<Record<GearSlot, Gear>> = {};
  for (const slot of GEAR_SLOTS) {
    const gear = library.gear.find((g) => g.id === character.gear[slot]);
    if (gear && fitsSlot(type, gear, slot) && canUse(type, gear)) {
      worn[slot] = gear;
    }
  }
  const main = worn.weapon;
  if (!main || handsFor(type, main) === 2) delete worn.offHand;
  return worn;
}

/** The gear a character wears, in slot order (see wornGear). */
export function equippedGear(library: Library, character: Character): Gear[] {
  const worn = wornGear(library, character);
  return GEAR_SLOTS.flatMap((slot) => (worn[slot] ? [worn[slot]] : []));
}
