import type { Character, Gear } from "@jforge/rules/core";
import { starterKit } from "@jforge/content/catalogue";
import {
  createRandom,
  estimateThreat,
  isBackLiner,
  randomEncounter,
  type BattleSetup,
  type CombatantDef,
  type Difficulty,
  type Item,
  type Placement,
  type Skill,
} from "@jforge/battle";
import type { Encounter, Reward, Run } from "./run";
import { levelledDef } from "./growth";
import { battleItems, withItemsLeft } from "./items";
import { memberDef } from "./loadout";
import { formationOf } from "./formation";
import { isClass, startingParty } from "./party";
import { currentEncounter, moveOn } from "./level";
import { levelWaiting } from "./progression";
import {
  BUDGET_SHARE,
  MAX_ENEMIES,
  RANK_LEVELS,
  YARDSTICK_SKILLS,
  battleGold,
  battleXp,
  expectedParty,
  mapLevel,
  toughness,
  xpShare,
} from "./scaling";

// The battles of a run: who the party meets, how strong, and what
// winning or losing does.

type Battle = Extract<Encounter, { kind: "battle" }>;

/** Kinds of enemy in one battle, at most. */
export const MAX_PACK_KINDS = 3;
export function gearOf(run: Run, id: string | undefined): Gear | undefined {
  return run.library.gear.find((g) => g.id === id);
}

/** The library's enemies as they fight at `level`, each with its character. */
function monstersAt(run: Run, level: number): Map<CombatantDef, Character> {
  return new Map(
    run.library.characters
      .filter((c) => !isClass(run.library, c))
      .flatMap((c): [CombatantDef, Character][] => {
        const def = levelledDef(run.library, c, level);
        return def ? [[def, c]] : [];
      }),
  );
}

/** Who the party can meet: the library's enemies, at `level`. */
export function monsterPool(run: Run, level: number): CombatantDef[] {
  return [...monstersAt(run, level).keys()];
}

/** `skill` with the numbers enemies are measured against (YARDSTICK_SKILLS). */
function yardstick(skill: Skill): Skill {
  const fixed = YARDSTICK_SKILLS[skill.id];
  if (!fixed) return skill;
  const { mpCost, power } = fixed;
  const { effect } = skill;
  if (
    power === undefined ||
    (effect.type !== "strike" && effect.type !== "damage")
  ) {
    return { ...skill, mpCost };
  }
  return { ...skill, mpCost, effect: { ...effect, power } };
}

/**
 * The enemies' threat budget for a battle of this difficulty: a share of
 * what as many base-class members in basic gear at the map's level would be.
 * Only how many are in the party counts, so classes, levels and gear gained
 * are the party's own advantage, and so are better skills: the heroes are
 * measured with fixed ones.
 */
export function threatBudget(run: Run, difficulty: Difficulty): number {
  const level = mapLevel(run.depth);
  const threats = startingParty(run.library).map((hero) => {
    const kitted = { ...starterKit(run.library, hero), level, xp: 0 };
    const def = memberDef(run.library, kitted);
    return def
      ? estimateThreat({ ...def, skills: def.skills?.map(yardstick) })
      : 0;
  });
  const average = threats.reduce((a, b) => a + b, 0) / (threats.length || 1);
  const expected = average * expectedParty(run.depth);
  return expected * BUDGET_SHARE[difficulty] * toughness(run.depth);
}

/**
 * The kinds of enemy in the battle with this seed: up to MAX_PACK_KINDS
 * of the pool, so one battle is wolves and vipers, the next a golem. The
 * first is a front-liner when the pool has one, so back-liners always have
 * a line to stand behind.
 */
export function packFor(pool: CombatantDef[], seed: number): CombatantDef[] {
  const random = createRandom(seed ^ 0x5eed);
  const left = [...pool];
  const kinds = 1 + Math.floor(random() * MAX_PACK_KINDS);
  const pack: CombatantDef[] = [];
  const take = (from: CombatantDef[]) => {
    const def = from[Math.floor(random() * from.length)]!;
    left.splice(left.indexOf(def), 1);
    pack.push(def);
  };
  const front = left.filter((def) => !isBackLiner(def));
  if (front.length > 0) take(front);
  while (left.length > 0 && pack.length < kinds) take(left);
  return pack;
}

/**
 * The enemies of a battle: as many as its budget pays for at the map's
 * level. If those are more than MAX_ENEMIES, fewer at a higher level.
 */
function enemiesFor(run: Run, encounter: Battle): Placement[] {
  const { seed, difficulty, rank } = encounter;
  const budget = threatBudget(run, difficulty);
  const lowest = mapLevel(run.depth) + RANK_LEVELS[rank];
  // The seed picks the same kinds at every level, so only they are levelled
  // on: deep maps try many levels, and the whole pool each time is slow.
  const pool = monstersAt(run, lowest);
  const pack = packFor([...pool.keys()], seed);
  for (let level = lowest; ; level += Math.ceil(level / 20)) {
    const monsters = pack.map((def) =>
      levelledDef(run.library, pool.get(def)!, level)!,
    );
    const pools = { party: [], monsters };
    const { placements } = randomEncounter(seed, difficulty, pools, budget);
    if (placements.length <= MAX_ENEMIES) return placements;
  }
}

/** The battle at the party's position; null when it isn't one. */
export function battleFor(run: Run): BattleSetup | null {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "battle") return null;
  const drawn = enemiesFor(run, encounter);
  // The enemies stand where the seed puts them, the party in formation.
  const cells = formationOf(run);
  const party = run.party.flatMap((member): Placement[] => {
    const def = memberDef(run.library, member);
    return def ? [{ def, side: "player", position: cells[member.id]! }] : [];
  });
  // A boss battle's enemies are bosses: Execute can't finish them.
  const enemies =
    encounter.rank === "boss"
      ? drawn.map((p) => ({ ...p, def: { ...p.def, boss: true } }))
      : drawn;
  return { placements: [...party, ...enemies], items: battleItems(run) };
}

/**
 * The seed the battle at the party's position is fought with. Fixed per
 * encounter, so coming back to a fight never rerolls its luck.
 */
export function battleSeed(run: Run): number {
  const encounter = currentEncounter(run);
  return encounter?.kind === "battle" ? encounter.seed ^ 0xba77 : 0;
}

/** The party gives its first command in the battle it stands at. */
export function commitBattle(run: Run): Run {
  return battleFor(run) && !run.committed ? { ...run, committed: true } : run;
}

/**
 * Leaving a battle: free before the party has acted, the end of the run
 * after.
 */
export function leaveBattle(run: Run): Run {
  return run.committed ? loseBattle(run) : run;
}

/**
 * The battle is won: everyone gains experience (levels wait for town), the
 * party loots the gold (no gear or items). `left` is what remains of the
 * items brought; without it, none were used.
 */
export function winBattle(
  run: Run,
  left: Item[] = [],
): { run: Run; reward: Reward } | null {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "battle") return null;
  const full = battleXp(run.depth, encounter.difficulty);
  const xp = run.party.map((c) =>
    Math.round(full * xpShare(levelWaiting(c), run.depth)),
  );
  const gold = battleGold(run.depth, encounter.difficulty);
  return {
    run: moveOn({
      ...withItemsLeft(run, left),
      party: run.party.map((c, i) => ({ ...c, xp: c.xp + xp[i]! })),
      gold: run.gold + gold,
      committed: false,
    }),
    reward: { xp, gold },
  };
}

/** The battle is lost (or drawn): the run ends here. */
export function loseBattle(run: Run): Run {
  return { ...run, defeated: true, committed: false };
}
