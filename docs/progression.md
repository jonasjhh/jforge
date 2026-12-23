# Stats, levels and progression

How a character's numbers come about and what they do, from the battle
engine (melee) through design (char) to a run (jrpg). Each section names
the code it describes; when a number there changes, change it here too.

In short: stats decide battles; levels (jrpg's) raise stats and unlock
skills; gear adds on top. Char designs everything at level 1 and knows no
levels; it can link classes into a graph, which jrpg2 is to walk. In jrpg,
levels, gear and skills change only in the town after each level of the
run, and enemies keep pace with whatever the party
gains, so progression changes how the party fights more than how easily
it wins.

## 1. Stats in battle (`modules/melee/shared`)

| Stat    | What it does                                                                                                                |
| ------- | --------------------------------------------------------------------------------------------------------------------------- |
| Max HP  | HP at the start of every battle.                                                                                            |
| Max MP  | MP at the start of every battle. Nothing restores MP during a fight, so it is the number of skills a unit casts per battle. |
| Attack  | Weapon hits and weapon skills.                                                                                              |
| Defence | Lets `50 / (50 + defence)` of physical damage through.                                                                      |
| Magic   | Spells, and also heals and revives.                                                                                         |
| Spirit  | Lets `50 / (50 + spirit)` of spell damage through.                                                                          |
| Speed   | Fills the turn gauge; a unit acts at 1000.                                                                                  |

- **Weapon hit** (`damage.ts`): attack × row factor × skill power ×
  defence factor × resistance × stance × random 0.9–1.1, at least 1
  unless the target is immune.
- **Spell** (`damage.ts`): power × magic × spirit factor × resistance ×
  stance × random 0.9–1.1.
- **Defence and spirit give diminishing returns** (`DEFENCE_K = 50`).
  Defence 16 lets 76% through; defence 27 lets 65% through.
- **Speed** (`timeline.ts`): twice the speed means twice the turns, which
  makes speed the strongest stat per point.
- **Rows** (`ROW_DEALT`, `ROW_TAKEN`): melee weapons deal and take ×1,
  ×0.75 and ×0.5 from and into the front, middle and back rows. A
  back-row swordsman hitting the back row deals ×0.25. Ranged weapons
  ignore rows.
- **Modifiers** (`stats.ts`): buffs, debuffs, statuses and gear apply as
  (stat + adds) × multipliers, never below 0.

## 2. Gear (`libs/rules/core/gear.ts`)

- **Stats with gear:** (stat before gear + every add) × every multiplier,
  rounded. HP is always at least 1.
- **Weapons:** a weapon also replaces the class's unarmed attack, so it
  changes reach, damage type and melee or ranged, not only numbers.
- **Hands:** a two-handed weapon hits at x1, a one-handed one at x1/1.75
  (`ONE_HANDED_POWER`) and a Dual Wield off-hand weapon at 0.75 of that
  (`OFF_HAND_POWER`), so two blades make x1. A class with nothing in its
  main hand hits with its own weapon at x1 (the Monk, with two fists of
  its own, hits with both: x1 together). A weapon hit counts attack;
  fists add half of speed (`Weapon.speedShare`), in battle and in the
  power estimate alike. A shield's block chance
  counts in threat as durability x1 / (1 − block/2). See "Hands" in
  [design.md](design.md).
- **Armour and jewellery:** a character wears seven pieces of armour
  (head, shoulders, body, hands, belt, legs, feet) of its armour class
  or a lighter one, and five of jewellery (neck, two rings, two
  trinkets). A full plate set adds about +18 defence and some HP, near
  the old heavy armour with its accessory; the body piece of plate slows
  (x0.9) and of mail less (x0.95). Jewellery spreads the old
  accessory's budget over five slots: small adds to one stat each. autob
  wears only weapon, off hand, body and one ring.
- **Restrictions:** a class can use only its categories; gear it can't
  use adds nothing. See "Gear restrictions" in [design.md](design.md).
- **Tiers** (jrpg, `world.ts`): Fine, Superior and Masterwork increase a
  piece's positive adds by +50%, +100% and +150%, and a shield's block
  by 5% a tier, up to 75%. Multipliers and drawbacks stay the same.

## 3. Levels (`modules/jrpg/shared/progression.ts`, `growth.ts`, `learning.ts`)

Levels belong to jrpg: a run keeps each member's level and experience.
Char's classes and enemy types have their level-1 stats.

- **Stats at a level:** base + growth × (level − 1), rounded, before
  gear. Levels run from 1 to 50 (`MAX_LEVEL`).
- **Stat growth** (`STAT_GROWTH`): one table with a row per class and
  enemy type. The classes and their creatures grow 8% of their level-1
  stats per level, speed 2%; the world's enemies have their own rows. A
  designed type with no row grows by those same shares
  (`DEFAULT_GROWTH`, `DEFAULT_SPEED_GROWTH`). The starter classes have
  exactly their starter stats at level 1.

  | Class                                  | Level 1            | Level 3            | Level 10            |
  | -------------------------------------- | ------------------ | ------------------ | ------------------- |
  | Warrior: HP / attack / defence / speed | 120 / 25 / 15 / 10 | 139 / 29 / 17 / 10 | 206 / 43 / 26 / 12  |
  | Mage: HP / MP / magic / spirit         | 70 / 60 / 24 / 18  | 81 / 70 / 28 / 21  | 120 / 103 / 41 / 31 |

  Growth is linear, but defence and spirit give diminishing returns, so
  offence gains more from levels than toughness does. Speed barely moves,
  so turn order stays mostly the same at every level.

- **Skill growth** (`SKILL_GROWTH`): one table with a row per skill, of
  what each caster level above 1 adds to any of its numbers (power, a
  status's power or ticks, MP cost, ...); counts and costs stay whole.
  Every row is empty for now, so skills grow through the caster's stats
  only: a level-5 witch's Fireball hits harder than a level-1 one because
  her magic is higher.
- **Summons** are at their summoner's level, grown by their type's row.
- **Skills learned** (`LEARNING_ORDER`): each class has its own order;
  it knows two skills at level 1 and learns one more each level until it
  knows them all. When a class gains a skill, its order is rebalanced. A
  class with no order, and every enemy, knows all its skills. A level-up
  early on often matters more for the skill it brings than for its stats.
- **Skills taken** (`loadout.ts`): a member takes at most four of the
  skills they know into battle (`MAX_SKILLS`), chosen in town.
- **Experience:** going from level L to L+1 costs 100 × L
  (`xpToNext`). It gathers on the road and is spent in town (`town.ts`),
  on as many levels as it pays for (`gainXp`); the rest carries over.

## 4. Threat (`libs/battle/engine/threat.ts`)

Threat is jrpg's and battle's. autob has none: it measures a team's
**encounter strength** in gold instead (`docs/design.md`).

A unit's threat estimates how dangerous it is:
`0.023 × √(offence × durability)`, at least 1. The formula is
`libs/rules/core/power.ts`, which takes its numbers (scale, defence
constant, damage over time) as tuning.

- **Offence:** stats, weapon reach and area skills.
- **Durability:** HP, defence and spirit, with bonuses for support and
  revives.
- **Growth:** threat grows with level and gear. The starter Warrior in basic
  gear is about 5.5 at level 1 and about 8.1 at level 3.

Threat decides how many enemies make up an encounter and how much
experience they pay.

## 5. A run (`modules/jrpg/shared/run.ts`, `battles.ts`, `finds.ts`, `town.ts`)

### What the party gains

- **Start:** the two chosen heroes set out at level 1 (`START_LEVEL`).
- **Experience per battle:** each member gains `40 × total enemy threat ÷
party size` (`XP_PER_THREAT`, `xpFor`).
  - The first battle on Normal pays a party of two about 150 each.
  - The whole first level is fought at level 1; its experience takes the
    party to about level 5 in the first town, 9 in the second and 12 in
    the third.
  - A bigger party splits the experience: four members level about half
    as fast per battle as two.
- **Recruits** join at the level of the weakest member, with that
  member's gathered experience.
- **Training** gives one member the experience of one level.
- **Gold**: looted from every won battle, 2.4 per point of enemy threat
  (`GOLD_PER_THREAT`) and double from elites and the final battle
  (`RANK_GOLD`): about 260 on the first level of the run, 690 on the
  second and 1,030 on the third. It buys gear in town (plain pieces 25
  to 60, as much again per tier), and spare gear sells for half. Consumables compete for the same gold: 15 to
  60 each, times the depth, at most three of each.
- **Gear** comes from finds and the shop, not from battles; both are a tier
  better per depth, with some luck.
- **HP and MP** are full at the start of every battle. Nothing carries
  over, so there is no reward for dragging a fight out to heal.

### How enemies keep pace

- **Enemy level** (`enemyLevelBonus`): enemies start at level 1
  (`START_LEVEL`) and go up by the party's average levels gained since
  the start, plus 1 per depth
  (`ENEMY_LEVELS_PER_DEPTH`). Elite battles add 2 more and the final
  battle of a level adds 3 (`RANK_LEVELS`).
- **Enemy count** (`threatBudget`): the total threat of an encounter's
  enemies is the party's own total threat × a share (`BUDGET_SHARE`: Easy
  0.52, Normal 0.86, Hard 0.98) × 1.02 per depth (`DEPTH_GROWTH`).

### What follows from this

- **Levels, gear and recruits don't make battles easier on their own.**
  - Each average level the party gains raises enemy levels by one.
  - The party's threat sets the budget, so better gear and more members
    bring more or stronger enemies.
  - Battles get somewhat harder with depth on purpose: +1 enemy level and
    +2% budget per level of the run.
- **Real advantages come from what the threat estimate misses:**
  - skills learned by level, especially those threat barely counts,
    such as Provoke pulling attacks off frail allies;
  - speed, which counts for more than its threat;
  - a party that works together: healing, buffs, area attacks on clumped
    enemies;
  - picking the four skills that fit the party;
  - consumables, which threat leaves out;
  - formation and rows;
  - choosing a route: around elites, through training and finds.
- **Training is the clearest gain.** Enemy levels follow the average, so
  one member's level in a party of two moves enemies about half a level
  (rounded). Like all levels, it counts from the next town on.
- **Measured win rates** for auto-played parties, counting every battle
  (a test keeps level 1 in these bands):

  | Depth | Easy | Normal | Elite | Final |
  | ----- | ---- | ------ | ----- | ----- |
  | 1     | 98%  | 86%    | 70%   | 70%   |
  | 2     | 98%  | 71%    | 53%   | 48%   |
  | 3     | 98%  | 64%    | 45%   | 53%   |

  Measured over 60 runs with the budget shares above, the party levelling
  and buying what it can use in each town, with the first four skills
  each member learned and no consumables (the AI uses none).

### Where to change the feel

- **To make levels feel more rewarding:** let enemies follow only part of
  the party's level gains (`enemyLevelBonus`), or leave the party's levels
  out of the budget (`threatBudget`).
- **To make depth harder or easier:** change `ENEMY_LEVELS_PER_DEPTH` and
  `DEPTH_GROWTH`.
- **To speed up or slow down levelling:** change `XP_PER_THREAT` or
  `xpToNext`.
- **To make a class or skill scale differently:** change its row in
  `STAT_GROWTH` or `SKILL_GROWTH`.

## 6. Class paths (planned for jrpg2)

jrpg2 is to be a separate game, built on the content and melee only,
with progression along the class graph (see "Class graph" in
[design.md](design.md)). The content holds the graph; these rules belong
to jrpg2 and are decided so far as
follows. jrpg ignores the graph.

- **Start** as a base class: Fighter (strength), Scout (agility) or
  Scholar (magic), from the catalogue. Each leads to
  tier 1 of broad roles (Guard, Warrior, Spearman; Archer,
  Duelist; Mage, Healer, Enchanter, Summoner);
  specialisation starts at tier 2.
- **Forward only:** a character takes links out of the class it holds,
  never back.
- **Taking two links at once** (a Warrior becoming both Paladin and
  Berserker) makes a **multiclass** character. What a multiclass
  character can use from its classes is not decided.
- **Skills start fresh:** after a change, the character has the new
  class's skills only. The class design rule of stand-ins for a source's
  key skills keeps that from feeling like a loss.
- **Stats add up along the path:** each level's growth comes from the
  class held at that level, so a long-time Warrior turned Mage stays
  tougher than a Mage from the start.
- **When a character may change class** is not decided.
