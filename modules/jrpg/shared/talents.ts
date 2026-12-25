import type { Library, Skill } from "@jforge/rules/core";
import { starterClassId } from "@jforge/content/catalogue";
import * as c from "@jforge/content/starter";
import type { Member } from "./run";
import { maxSkillLevel } from "./improve";

// The talent trees, one per class: jrpg's own, char only says which skills a
// class has. Every level above the first gives a point, spent in town
// (town.ts) on unlocking a skill of the tree or on improving one
// (improve.ts). When a class gains a skill, it gets a place here in the same
// change.

/** One theme of a tree: its skills from the top down, each opening the next. */
export interface Branch {
  name: string;
  skills: string[];
}

export interface TalentTree {
  branches: Branch[];
  /** The skills known from the start: the first of the first two branches. */
  start: string[];
  /** A last skill, open once FINAL_BRANCHES branches are finished. */
  final?: string;
}

/** The skill level at which a skill opens the one below it. */
export const OPENING_LEVEL = 2;
/** Branches to unlock to the end before a tree's final skill opens. */
export const FINAL_BRANCHES = 2;

function tree(branches: Record<string, string[]>, final?: string): TalentTree {
  const list = Object.entries(branches).map(([name, skills]) => ({
    name,
    skills,
  }));
  return {
    branches: list,
    start: list.slice(0, 2).map((b) => b.skills[0]!),
    ...(final ? { final } : {}),
  };
}

/** The talent tree of each class, by class id. */
export const TALENT_TREES: Record<string, TalentTree> = {
  // The base classes.
  "class-fighter": tree({ Attack: ["power-strike"], Defence: ["brace"] }),
  "class-scout": tree({ Knives: ["throwing-knife"], Aim: ["focus"] }),
  "class-scholar": tree({ Arcane: ["magic-missile"], Healing: ["mend"] }),
  // The secondary classes.
  "class-guard": tree({
    Blows: ["heavy-blow", "shield-slam"],
    Bulwark: ["iron-stance", "provoke", "second-wind"],
  }),
  "class-spearman": tree({
    Spear: ["thrust", "piercing-thrust"],
    Formation: ["spear-wall", "close-ranks", "rally"],
  }),
  "class-duelist": tree({
    Blade: ["lunge", "puncture", "disarm"],
    Guard: ["parry", "footwork"],
  }),
  "class-enchanter": tree(
    {
      Blades: ["summon-magic-blade", "arcane-edge", "true-flight"],
      Wards: ["reinforce-armour", "mirror-image", "soul-link"],
      Hexes: ["enfeeble", "brittle-armour", "unravel"],
    },
    "prolong",
  ),
  [starterClassId(c.warrior.id)]: tree({
    Sweeps: [c.cleave.id, c.rend.id, c.warCry.id],
    Might: [c.mightySwing.id, c.execute.id],
  }),
  [starterClassId(c.archer.id)]: tree({
    Precision: [c.aimedShot.id, c.pinningShot.id],
    Barrage: [c.volley.id, c.quickShot.id, c.fireArrow.id],
  }),
  [starterClassId(c.mage.id)]: tree({
    Arcane: [c.arcaneBlast.id, c.arcaneExplosion.id],
    Mana: [c.manaShield.id, c.evocation.id, c.manaTap.id],
  }),
  [starterClassId(c.healer.id)]: tree({
    Mending: [c.heal.id, c.cure.id, c.revive.id],
    Light: [c.regen.id, c.smite.id],
  }),
  // The specialisations.
  [starterClassId(c.lancer.id)]: tree({
    Lance: [c.skewer.id, c.armourPierce.id, c.charge.id],
    Control: [c.hook.id, c.staggeringThrust.id, c.weakeningStrike.id],
  }),
  [starterClassId(c.chronomancer.id)]: tree({
    Hasten: [c.haste.id, c.quicken.id, c.rewind.id],
    Delay: [c.slow.id, c.timeBomb.id],
  }),
  [starterClassId(c.warlock.id)]: tree({
    Shadow: [c.drain.id, c.curse.id],
    Pact: [c.bloodBolt.id, c.summonImp.id, c.sacrifice.id],
  }),
  [starterClassId(c.rogue.id)]: tree({
    Shadows: [c.vanish.id, c.shadowstep.id, c.smokeBomb.id],
    Blades: [c.poisonBlade.id, c.coupDeGrace.id],
  }),
  [starterClassId(c.paladin.id)]: tree({
    Judgement: [c.judgment.id, c.consecrate.id],
    Protection: [c.aegis.id, c.blessing.id, c.lastRites.id],
  }),
  [starterClassId(c.geomancer.id)]: tree({
    Stone: [c.raiseBoulder.id, c.shatter.id, c.meteor.id],
    Earth: [c.stoneSkin.id, c.upheaval.id, c.petrifySkill.id],
  }),
  [starterClassId(c.phalanx.id)]: tree({
    Push: [c.shieldBash.id, c.pushOfPike.id],
    Wall: [c.shieldWall.id, c.setSpears.id, c.intercept.id],
  }),
  [starterClassId(c.sage.id)]: tree({
    Arcane: [c.rebuke.id, c.manaBurn.id, c.arcaneWave.id],
    Binding: [c.expose.id, c.silence.id],
  }),
  "class-eldritch-knight": tree({
    Shadow: ["shadow-edge", "umbral-sweep"],
    Blood: ["blood-pact"],
  }),
  "class-spellblade": tree({
    Blade: ["arc-slash", "blink-strike"],
    Flame: ["fire-shield"],
  }),
  "class-ranger": tree({
    Hunt: ["hunters-mark", "piercing-arrow"],
    Falconry: ["release-falcon"],
  }),
  "class-necromancer": tree({
    Decay: ["wither", "soul-harvest"],
    Graves: ["raise-skeleton"],
  }),
  "class-druid": tree({
    Growth: ["rejuvenation", "barkskin"],
    Wild: ["thorns", "bear-form"],
  }),
  "class-stormcaller": tree({
    Lightning: ["chain-lightning", "storm-cloud"],
    Thunder: ["thunderclap"],
  }),
  "class-cleric": tree({
    Mercy: ["grace", "prayer", "rebirth"],
    Faith: ["ward", "atonement", "torment"],
  }),
  "class-berserker": tree({
    Carnage: ["sunder", "whirlwind"],
    Rage: ["frenzy", "bloodletting-strike"],
  }),
  "class-assassin": tree({
    Wire: ["garrote", "bleed-out"],
    Knives: ["dual-strike", "assassinate"],
  }),
  "class-frostguard": tree({
    Frost: ["freezing-strike", "frost-nova"],
    Ice: ["frost-armour"],
  }),
  "class-monk": tree({
    Fists: ["hundred-fists", "koppo-strike", "flying-kick"],
    Body: ["meditate", "golden-bell"],
  }),
  "class-dragoon": tree({
    Dragon: ["dragon-breath", "dragon-roar"],
    Lance: ["lancet"],
  }),
  "class-elementalist": tree({
    Fire: ["fireball", "firewall"],
    Storm: ["frost-lance", "lightning-bolt"],
  }),
};

/** Who has talents: a member, or anyone at their class and level. */
type Talented = Pick<Member, "archetypeId" | "level" | "talents">;

/** Every skill of a tree, branch by branch, the final one last. */
export const treeSkills = (tree: TalentTree): string[] => [
  ...tree.branches.flatMap((b) => b.skills),
  ...(tree.final ? [tree.final] : []),
];

/**
 * The skill level of every skill a member knows, in the order unlocked;
 * null if their class has no tree, which knows all its skills.
 */
export function skillLevels(member: Talented): Record<string, number> | null {
  const tree = TALENT_TREES[member.archetypeId];
  if (!tree) return null;
  return (
    member.talents ??
    Object.fromEntries(tree.start.map((id) => [id, 1] as const))
  );
}

/** Points a member has yet to spend: one per level above 1, less those used. */
export function pointsLeft(member: Talented): number {
  const tree = TALENT_TREES[member.archetypeId];
  if (!tree) return 0;
  const levels = Object.values(skillLevels(member)!);
  const spent = levels.reduce((sum, n) => sum + n, 0) - tree.start.length;
  return member.level - 1 - spent;
}

/** What a skill the member doesn't know waits for; null if it is open. */
export function lockedBy(
  tree: TalentTree,
  levels: Record<string, number>,
  skillId: string,
): { kind: "above" | "start"; skillIds: string[] } | { kind: "final" } | null {
  const opens = (id: string) => (levels[id] ?? 0) >= OPENING_LEVEL;
  if (skillId === tree.final) {
    const finished = tree.branches.filter((b) =>
      b.skills.every((id) => levels[id]),
    );
    return finished.length >= FINAL_BRANCHES ? null : { kind: "final" };
  }
  const branch = tree.branches.find((b) => b.skills.includes(skillId));
  const above = branch?.skills[branch.skills.indexOf(skillId) - 1];
  if (above) return opens(above) ? null : { kind: "above", skillIds: [above] };
  return tree.start.some((id) => id === skillId || opens(id))
    ? null
    : { kind: "start", skillIds: tree.start };
}

/** Whether a member can spend a point on a skill now. */
export function canSpendOn(
  library: Library,
  member: Talented,
  skillId: string,
): boolean {
  const tree = TALENT_TREES[member.archetypeId];
  const skill = library.skills.find((s: Skill) => s.id === skillId);
  if (!tree || !skill || pointsLeft(member) <= 0) return false;
  if (!treeSkills(tree).includes(skillId)) return false;
  const levels = skillLevels(member)!;
  const level = levels[skillId];
  return level === undefined
    ? lockedBy(tree, levels, skillId) === null
    : level < maxSkillLevel(skill);
}

/** Whether a member has a point and something to spend it on. */
export function canSpend(library: Library, member: Talented): boolean {
  const tree = TALENT_TREES[member.archetypeId];
  return (
    !!tree && treeSkills(tree).some((id) => canSpendOn(library, member, id))
  );
}
