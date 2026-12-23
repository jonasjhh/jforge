import { starterClassId } from "@jforge/content/catalogue";
import { type CombatantDef } from "@jforge/battle";
import * as c from "@jforge/content/starter";

// jrpg owns how a class grows: the order each class learns its skills in.
// char only says which skills a class has. A class learns the first two at
// level 1 and one more every level after. When a class gains a skill, its
// order here is rebalanced in the same change.

/** Skills learned at level 1. */
export const FIRST_LEVEL_SKILLS = 2;

/** The order each class learns its skills in, by class id. */
export const LEARNING_ORDER: Record<string, string[]> = {
  [starterClassId(c.warrior.id)]: [
    c.cleave.id,
    c.mightySwing.id,
    c.rend.id,
    c.warCry.id,
    c.execute.id,
  ],
  [starterClassId(c.archer.id)]: [
    c.aimedShot.id,
    c.volley.id,
    c.pinningShot.id,
    c.quickShot.id,
    c.fireArrow.id,
  ],
  [starterClassId(c.mage.id)]: [
    c.arcaneBlast.id,
    c.manaShield.id,
    c.evocation.id,
    c.arcaneExplosion.id,
    c.manaTap.id,
  ],
  [starterClassId(c.healer.id)]: [
    c.heal.id,
    c.regen.id,
    c.cure.id,
    c.revive.id,
    c.smite.id,
  ],
  [starterClassId(c.lancer.id)]: [
    c.skewer.id,
    c.hook.id,
    c.armourPierce.id,
    c.staggeringThrust.id,
    c.weakeningStrike.id,
    c.charge.id,
  ],
  [starterClassId(c.chronomancer.id)]: [
    c.haste.id,
    c.slow.id,
    c.quicken.id,
    c.timeBomb.id,
    c.rewind.id,
  ],
  [starterClassId(c.warlock.id)]: [
    c.drain.id,
    c.bloodBolt.id,
    c.summonImp.id,
    c.curse.id,
    c.sacrifice.id,
  ],
  [starterClassId(c.rogue.id)]: [
    c.vanish.id,
    c.shadowstep.id,
    c.poisonBlade.id,
    c.smokeBomb.id,
    c.coupDeGrace.id,
  ],
  [starterClassId(c.paladin.id)]: [
    c.aegis.id,
    c.lastRites.id,
    c.consecrate.id,
    c.judgment.id,
    c.blessing.id,
  ],
  [starterClassId(c.geomancer.id)]: [
    c.raiseBoulder.id,
    c.shatter.id,
    c.upheaval.id,
    c.stoneSkin.id,
    c.petrifySkill.id,
    c.meteor.id,
  ],
  [starterClassId(c.phalanx.id)]: [
    c.shieldWall.id,
    c.shieldBash.id,
    c.setSpears.id,
    c.intercept.id,
    c.pushOfPike.id,
  ],
  [starterClassId(c.sage.id)]: [
    c.expose.id,
    c.silence.id,
    c.manaBurn.id,
    c.rebuke.id,
    c.arcaneWave.id,
  ],
  // The base classes of the class graph: both skills at level 1.
  "class-fighter": ["power-strike", "brace"],
  "class-scout": ["throwing-knife", "focus"],
  "class-scholar": ["magic-missile", "mend"],
  // The designed tier-1 classes of the class graph.
  "class-guard": [
    "heavy-blow",
    "iron-stance",
    "provoke",
    "shield-slam",
    "second-wind",
  ],
  "class-spearman": [
    "thrust",
    "spear-wall",
    "piercing-thrust",
    "rally",
    "close-ranks",
  ],
  "class-duelist": ["lunge", "parry", "footwork", "puncture", "disarm"],
  "class-enchanter": [
    "summon-magic-blade",
    "reinforce-armour",
    "mirror-image",
    "unravel",
    "prolong",
    "enfeeble",
    "arcane-edge",
    "brittle-armour",
    "true-flight",
    "soul-link",
  ],
  // The tier-2 classes of the class graph.
  "class-eldritch-knight": ["shadow-edge", "blood-pact", "umbral-sweep"],
  "class-spellblade": ["arc-slash", "blink-strike", "fire-shield"],
  "class-ranger": ["hunters-mark", "piercing-arrow", "release-falcon"],
  "class-necromancer": ["raise-skeleton", "wither", "soul-harvest"],
  "class-druid": ["rejuvenation", "thorns", "barkskin", "bear-form"],
  "class-stormcaller": ["chain-lightning", "thunderclap", "storm-cloud"],
  "class-cleric": [
    "ward",
    "atonement",
    "prayer",
    "grace",
    "torment",
    "rebirth",
  ],
  "class-berserker": ["sunder", "whirlwind", "bloodletting-strike", "frenzy"],
  "class-assassin": ["garrote", "dual-strike", "bleed-out", "assassinate"],
  "class-frostguard": ["freezing-strike", "frost-armour", "frost-nova"],
  "class-monk": [
    "hundred-fists",
    "koppo-strike",
    "flying-kick",
    "meditate",
    "golden-bell",
  ],
  "class-dragoon": ["lancet", "dragon-breath", "dragon-roar"],
  "class-elementalist": [
    "fireball",
    "frost-lance",
    "lightning-bolt",
    "firewall",
  ],
};

/** How many skills of its order a class has learned at `level`. */
export function skillsLearnedAt(level: number): number {
  return Math.max(0, FIRST_LEVEL_SKILLS + level - 1);
}

/**
 * `def` with only the skills its class has learned at `level`, in the
 * order learned. A class with no order here keeps every skill it has.
 */
export function withLearnedSkills(
  def: CombatantDef,
  classId: string,
  level: number,
): CombatantDef {
  const order = LEARNING_ORDER[classId];
  if (!order) return def;
  const learned = order.slice(0, skillsLearnedAt(level));
  const skills = learned.flatMap(
    (id) => def.skills?.filter((s) => s.id === id) ?? [],
  );
  return { ...def, skills };
}
