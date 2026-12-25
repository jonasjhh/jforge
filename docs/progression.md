# Stats, levels and progression

How a character's numbers come about and what they do, from the battle
engine (melee) through design (char) to a run (jrpg). Each section names
the code it describes; when a number there changes, change it here too.

In short: stats decide battles; levels (jrpg's) raise stats and unlock
skills; gear adds on top. Char designs everything at level 1 and knows no
levels; it links classes into a graph, which jrpg walks. In jrpg,
levels, classes, gear and skills change only in the town after each level of the
run, and enemies keep pace with the map, not the party, so being ahead of the
map makes battles easier.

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

## 3. Levels (`modules/jrpg/shared/progression.ts`, `growth.ts`, `talents.ts`, `improve.ts`)

Levels belong to jrpg: a run keeps each member's level and experience.
Char's classes and enemy types have their level-1 stats.

- **Stats at a level:** base + growth × (level − 1), rounded, before
  gear. Levels run from 1 to 100 (`MAX_LEVEL`).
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
  Every row is empty for now, so a skill nobody improves grows through the caster's stats only: a level-5 witch's Fireball hits harder than a level-1 one because
  her magic is higher.
- **Summons** are at their summoner's level, grown by their type's row.
- **Talent points** (`pointsLeft`): every level above 1 brings one, spent
  in the training hall on unlocking a skill or on improving one. They are
  counted, not kept: level − 1, less what the member's skills have taken.
  A recruit comes with theirs unspent, to spend in the next town.
- **Talent trees** (`TALENT_TREES`): one per class, holding all its skills
  in two or three themed branches. The first skills of the first two
  branches are known from level 1. A skill opens once the one above it is
  at skill level 2; the top of a third branch once either starting skill
  is; a final skill (the Enchanter's Prolong) once two branches are
  unlocked to the end. When a class gains a skill, it gets a place in the
  tree in the same change. A class with no tree, and every enemy, knows
  all its skills, at skill level 1.
- **Skill levels** (`improvedSkill`): from 1 to 10, each above 1 adding a
  tenth of the skill's strength for the same MP:
  - damage, healing and shields: the power (an Execute's threshold);
  - buffs and debuffs: how far they are from x1 (x1.3 becomes x1.33; x0.5
    works as a division by 2, which becomes 2.1). How long they last and
    their drawbacks stay the same;
  - summons: the creature's HP, attack and magic;
  - skills with nothing to strengthen (Cure, Mirror Image, Provoke, moves,
    and Garrote, whose wound goes by the target's max HP): 1 MP less a
    level, down to half, which is as far as they go.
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

- **Start:** a hero of each base class, the Fighter Gareth, the Scout
  Linnet and the Scholar Pip, set out at level 1 (`START_LEVEL`).
- **Experience per battle** (`battleXp`, `scaling.ts`): a typical road's
  battles together pay the levels from this map's to the next one's: two a
  map up to map 5, then one. The first maps are shorter (`EARLY_LENGTHS`:
  5, 7, 9 and 11 stops), so each of their battles pays more. Easy battles weigh 0.6, Normal 1, Hard 1.5.
  - It isn't split: party size doesn't matter.
  - Members ahead of the next map gain 10% less per level, those behind
    this one 10% more (`xpShare`, between nothing and double).
- **Recruits** join at the map's level, in basic gear of its tier and as
  far along the class graph as the map expects (`mapStep`): base classes on
  maps 1 and 2, secondary ones on 3 to 5, specialists from map 6. In a full
  party of five one takes a member's place for good.
- **Training** gives one member the experience of one level, however far
  ahead they are.
- **Gold** (`battleGold`): 30 for a Normal battle, 18 for an Easy and 60
  for a Hard one, times the map's price level (`priceLevel`: its gear tier
  plus one). A map pays about 300 times that:
  the short first maps pay more a battle, to the same total.
- **Prices** rise by the same price level: plain gear costs 25 to 60, as
  much again per tier, and sells for half; consumables cost 15 to 60, at
  most three of each. Carrying three of all five costs 495 times the price
  level, more than a map pays, so gold keeps its use.
- **Gear** comes from finds and the shop, not from battles. Its tier is the
  map's (`mapTier`): one better a map up to map 4, then every five maps,
  with luck one or two better. Tier 12 is found on map 50, 22 on map 100.
- **HP and MP** are full at the start of every battle. Nothing carries
  over, so there is no reward for dragging a fight out to heal.

### How enemies keep pace

- **Enemy level** (`mapLevel`): 1, 3, 5, 7, 9, then one more a map,
  without end. Elite battles add 2 and the final battle 3 (`RANK_LEVELS`).
- **Enemy count** (`threatBudget`): the total threat of an encounter's
  enemies is that of as many base-class members as the map expects
  (`expectedParty`: 3.3, 3.8, 4.25 and 4.7 on the first maps, then five), in
  basic gear at the map's level × a share (`BUDGET_SHARE`: Easy 0.6, Normal 0.97, Hard 1.02) × the map's
  `toughness`. Those members are measured with a fixed copy of their skills'
  numbers (`YARDSTICK_SKILLS`), so changing a base class's skill doesn't bring stronger enemies; the copy changes only to change the enemies.
- **Toughness**: 1.2% more a map, plus up to 60% over the first maps for
  the gear a party has by then, and 2.2% per level of the map above 1 for the
  talent points they bring (`TALENT_WORTH`), up to 36 points, where four
  skills are at their best; the second map is eased.
- **At most ten enemies** (`MAX_ENEMIES`): a bigger budget goes into their
  level.
- **Dearer kinds** (`threatCost.ts`): some enemies play stronger than their
  estimate, so they take more of the budget and fewer of them come, each as
  strong as ever. Healers of others cost 30% more, those that hurt from
  afar (a ranged weapon or a damage spell) 20%, the Raider 10%. Only the
  highest counts, and experience and gold don't change.

### What follows from this

- **Levels, gear, new classes and better skills make battles easier**, as enemies answer
  none of them.
  Nor do they answer the party's size: a recruit is all gain, and going on
  with three members wins only about 3 in 10 battles from map 4.
- **Training is a lead on the map.** Spread over the party it keeps
  everyone about a level ahead. All of it on one member puts them about 5
  levels ahead by map 10, 10 by map 20 and 20 by map 50.
- **Going on gets harder in the end:** each map adds toughness, and past
  map 96 enemies outgrow the party's highest level, while gear goes on.
- **What the estimate misses** helps too: speed, a party that works
  together, the four skills that fit it, consumables, formation, and a
  route around elites and through finds.
- **Measured win rates** for auto-played parties, counting every battle
  (a test keeps map 1 in its bands):

  | Map | Easy | Normal | Elite | Final |
  | --- | ---- | ------ | ----- | ----- |
  | 1   | 100% | 87%    | 86%   | 70%   |
  | 2   | 100% | 85%    | 88%   | 85%   |
  | 3   | 98%  | 88%    | 89%   | 95%   |
  | 5   | 100% | 84%    | 79%   | 68%   |
  | 10  | 100% | 87%    | 82%   | 80%   |
  | 20  | 100% | 88%    | 93%   | 85%   |
  | 50  | 94%  | 65%    | 50%   | 62%   |
  | 75  | 94%  | 64%    | 43%   | 38%   |
  | 100 | 88%  | 51%    | 40%   | 50%   |

  Maps 1 to 5 are measured over 40 runs that recruit whenever they can, 10
  and 20 over 27 runs and the maps beside them; the deeper ones are from
  before talent trees (so elite and final rates are rough). The party
  levels, takes on new classes as soon as it can (any that is open), buys
  gear in each town and spreads its talent points evenly, with the first
  four skills each member unlocked and no consumables (the AI uses none).
  Putting every point into one skill first wins a few points more; a
  party that never spends any wins only about half its Normal battles from
  map 5.

### Where to change the feel

- **To make depth harder or easier:** change `toughness`.
- **To make the first maps longer, or their enemies more:** change
  `EARLY_LENGTHS` or `EARLY_PARTIES`.
- **To speed up or slow down levelling:** change `mapLevel`, which enemies
  and experience both follow.
- **To let a party get further ahead:** change `xpShare`.
- **To let members advance sooner or later:** change `ADVANCE_LEVELS`;
  the classes of recruits follow.
- **To make a class or skill scale differently:** change its row in
  `STAT_GROWTH` or `SKILL_GROWTH`.
- **To make talent points matter more:** change `SKILL_LEVEL_SHARE`, and
  `TALENT_WORTH` with it, which is what enemies get for them.

## 6. Class paths (`modules/jrpg/shared/paths.ts`)

Members advance along the class graph (see "Class graph" in
[design.md](design.md)), which the content holds; when and how is jrpg's.

- **Start** as a base class: Fighter (strength), Scout (agility) or
  Scholar (magic).
- **Two steps** (`ADVANCE_LEVELS`): to a secondary class from level 5, to a
  specialisation from level 10. A party that keeps up gets there in the
  towns after maps 2 and 5; training gets a member there sooner. Advancing
  is free, done in the training hall, and can wait as long as the player
  likes.
- **One link at a time, forward only:** any one class it comes from is
  enough to reach a class (a Guard can become a Paladin without having been
  a Healer), and there is no way back. There are no multiclass characters.
- **Skills start fresh:** after a change, the character has the new
  class's first two skills only, and every talent point back to spend in the
  new tree. The class design
  rule of stand-ins for a source's key skills keeps that from feeling like
  a loss.
- **Stats add up along the path:** they are the new class's level-1 stats
  plus, for each level, the growth of the class held then (`Member.past`),
  so a Guard who was a Fighter differs from one recruited as a Guard.
- **Gear:** what the new class can't use goes in the bag. If that takes the
  weapon, they get the class's basic one at the map's tier.
- **Enemies don't answer it:** their numbers go by the size of the party.
  Advancing at once wins auto-played parties about 10 points more of their
  Normal battles on maps 4 to 8 than never advancing.
- **Where no path leads:** the Summoner has too few skills yet and isn't in
  jrpg. Every class it leads to can be reached another way. The Archer leads only to the Ranger.
