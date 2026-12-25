# jforge game framework: design

jforge is a small game development framework: content (classes, enemy
types, skills, gear, characters) is written as code in **libs/content**,
fought with in **melee**, used in games such as **jrpg** and **autob**,
and browsed read-only in **char**. The combat is inspired by classic time-based JRPG battles
(gauges that fill with speed, front and back rows, elements), but all
content (classes, monsters, skills, names) is original.

How stats, gear, levels and a run's progression add up, and where to tune
them, is in [progression.md](progression.md).

## Modules

```
rules                      (nothing)
look                       (nothing)
content  <- rules
battle   <- rules, look
char     <- rules, content, look
melee    <- battle, content, rules, look
jrpg     <- battle, content, rules, look
autob    <- content, rules, look
crazy-trains <- look
```

| Package        | Role                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `battle`       | A library: the battle engine (units on the grid, targeting and threat) and its screen. Runs any fight it is given.                                       |
| `melee`        | The arena: tries the battle engine on its own test units.                                                                                                |
| `rules`        | A library: the design format (stats, damage types, traits, statuses, skills, creatures), what content is and the logic on it.                            |
| `look`         | A library: portraits, colours, the font and base styles, the same in every game.                                                                         |
| `content`      | A library: the content as code. `catalogue/` holds all of it; `jrpg/` and `autob/` say what each game uses.                                              |
| `char`         | The codex: shows all content, or one game's, read-only. Saves only which tab and game were open.                                                         |
| `jrpg`         | The game: runs through levels of encounters. Uses battle for fights and its content for the party, enemies and gear.                                     |
| `autob`        | An autobattler: shop, bench and a hex board. Makes characters of its content's classes for its shop and the house's teams, with its own engine.          |
| `crazy-trains` | A train game of its own, with none of the content: throw switches to lead trains to their stations. Its rules are in [crazy-trains.md](crazy-trains.md). |

**rules imports nothing of jforge's.** It owns the design format, and
compiles content into creatures. **battle depends only on rules and
look**: it
accepts plain data (a party and an encounter of creatures) and adds what
its battle needs, how a unit picks targets and how dangerous it counts.
Those are each game's, never the design's. **No package imports char**.
**A library that is only look (`look`: pictures, colours, fonts, styles)
may be used by any package**, since it holds no rules or content.
ESLint enforces it.

## Battle engine (`libs/battle`)

Pure TypeScript, no React, usable in the browser and the Worker.

- **Pure and deterministic.** `advance(state)` and `act(state, command)`
  return a new state plus a list of events. The random number generator's
  seed lives in the state, so the same setup, seed and commands always give
  the same fight: testable, replayable, and able to run thousands of
  automated fights for balance.
- **Events drive the screen.** The UI animates from events (turn ready,
  attack, damage, knocked out, battle over) and never calculates rules.

### Grid

Each side has **5 columns x 3 rows** (row 0 front, 1 middle, 2 back). One
unit per cell (multi-cell bosses later). **Up to 5 player characters**;
enemies may fill more cells.

**Reach comes from the weapon** (done). Columns line up across the two
grids: column 2 faces enemy column 2. Within a column, living units are
counted from the front; a unit is covered by the units in front of it, and
an empty front cell leaves the unit behind it exposed.

| Weapon       | Columns                        | Depth                         |
| ------------ | ------------------------------ | ----------------------------- |
| Sword, claws | Own column and both neighbours | Front-most unit only          |
| Spear, pike  | Own column and both neighbours | Front-most and the one behind |
| Bow, staff   | Any                            | Front-most unit only          |
| Crossbow     | Any                            | Front-most and the one behind |
| Halberd      | Own column and both neighbours | Front-most and the one behind |

A **staff** (and the Geomancer's rod) casts bolts of its own type at
range (arcane; a Healer's or Cleric's holy, a Necromancer's shadow, a
Stormcaller's lightning, an Elementalist's fire; the rod's blunt), but
from the front row, on the enemy's front row within a column, it is
swung in melee for blunt damage (`Weapon.close`), so a caster up front
does not hit as a back-row archer would. A **crossbow** loads slower
than a bow (it starts further back on the gauge, -700) but reaches
past the front-most unit. A wand has no `close`: it only casts.

**Cover holds against skills too** (done): a skill aimed at a single
enemy (damage, a debuff, a heave) can only pick an **exposed** one, the
front-most living unit in its column, as a bow does; any column is fine.
Areas still land on covered units. A skill with `ignoreCover` may single
out any visible enemy (Aimed Shot; Volley's strike also reaches past
cover); char can set it on any skill. So a caster can't focus a frail
unit that stands behind a friend.

**The board shows cover when it matters** (done): while the player aims an
attack or a single-target skill, an enemy that only cover keeps out of
reach shows a shield in place of its bars (its name stays). In the Move
menu, a cell where the step would end behind a living ally shows the
shield. While an enemy's attack or single-target skill is shown, the party
members it couldn't single out because of cover show the same shield.
Areas show none, as they land on covered units anyway.

A weapon is data (`columns`, `depth`), so equipment can swap it and char
can design new ones. A melee unit with no enemy in range may attack the
nearest occupied column instead (`reach.ts`).

**Moving** (done): a unit may step to an adjacent empty cell on its own
side (knocked-out units still block their cell). It costs half a turn: the
gauge drops to half instead of empty. Reach, cover and area spill follow
the new position at once. AI units move too (see Enemy AI).

**Rows matter for melee** (done). Every weapon is melee or ranged; spells
count as ranged. Melee damage dealt is x1 / x0.75 / x0.5 from the front /
middle / back row, and melee damage taken is x1 / x0.75 / x0.5 in those
rows; they stack (back row hitting back row: x0.25). Ranged weapons and
spells ignore rows. Reach is unchanged. The AI's expected damage includes
it. A **flying** weapon (`flying`, the Falcon's Talons) drops the row
factor both ways: its holder's melee hits are full from any row into any
row, and melee hits on its holder are full in any row.

**Push and pull** (done, Lancer's Hook): a `strike` skill effect is a
weapon attack (reach, rows, damage type) at a power, with an optional
`push` (negative pulls). If the destination is off the grid or occupied
(knocked-out units count), the target doesn't move and takes a collision
instead: x1.5 damage, reported before the blow.

**Armour Pierce** (Lancer): a spear strike at x1.0 where only half the
target's defence counts (`armourPierce: 0.5` on a strike), 5 MP. Modifiers
to defence (Shield Wall, Braced) are halved with it; spirit is untouched.
With DEFENCE_K 50 it adds about a sixth against defence 20 and a quarter
against 40, so it pays against armoured foes and the Phalanx.

**Staggering Thrust** (Lancer): a spear strike at x0.8 that knocks a
quarter of a full gauge off a target it doesn't knock out (`stagger: 0.25`
on a strike, see stagger.ts), 5 MP: its next turn comes later, at once,
where Slow works over time. Never below 0, a gauge already below 0 (a
bow's late start) is left as it is, and a unit busy casting is not
affected. A ready unit knocked below full leaves the ready queue. The AI
values the gauge lost the way a gauge effect is valued.

**Weakening Strike** (Lancer, and jrpg's Viper): a weapon strike at x0.8 that **weakens** a
target it doesn't knock out: for 150 game time every hit it deals, weapon,
skill or spell, is x0.75 (`weaken: 0.75` on the strike, the "Weakened" status in
weaken.ts, its `dealt` strength), 5 MP. It is the mirror of
Expose. Damage over time and bombs it applies while weakened are set
x0.75 too, as with Blessing. Previews and the AI see it; the AI values it
as any status.

**Defend and Wait** (done): two commands every unit has, always allowed.
**Defend** spends the whole turn; until the unit acts again, every hit on it
(weapons, spells, collisions) is halved. Damage over time is not, and the
damage preview and the AI's expected damage include it. **Wait** does
nothing and keeps three quarters of the gauge, so the unit acts again soon:
a way to let an ally go first or to wait for an enemy to come into reach.
Monsters don't use either yet.

Area effects are **targeting shapes** (`SkillArea`): single, plus (the
cell and its four neighbours), square (3x3), line (the target and the
unit behind it), row, column (the aimed cell's whole column, front to back),
reach (whatever the weapon reaches), near (the caster's own cell and the
four next to it, across and along, on its own side only, so it never
spills onto the enemy grid as a plus aimed at the front row would) and
wave. A
**wave** is aimed at its caster and rolls forward from the row in front
of it, three columns wide (the caster's and its neighbours), to the
enemy back row. From the middle or back row it first runs over the
caster's own rows in front, hitting allies there. It loses a quarter of
its strength per row after the first it hits (`WAVE_FADE`, `wave.ts`),
and its hit ignores the row factor (the fade stands in for it).

### Time

Each unit has a gauge from 0 to 1000 that fills at `speed` per unit of game
time. It starts a battle at 0, or at the weapon's `startGauge`: a bow's is
-500 (drawing and nocking takes time), so an archer acts after most units
at first however fast it is, then at its full rate. Effects that halve a
gauge never raise one still below 0. The engine jumps straight to the next moment something happens (a
unit is ready, a modifier expires) instead of ticking frame by frame.

- **Time freezes** while a player unit waits for a command, and during
  animations (the UI simply doesn't call `advance` until it is done).
- Monsters (AI) act immediately when ready.
- Units ready at the same moment act by speed, then by ID.
- Haste and Slow are speed modifiers (x1.5, x0.5); Petrify stops a
  gauge filling.
- Durations are in game time, not turns: haste gives more actions during a
  poison, but does not make it end sooner.
- If no unit can ever act again (everyone stopped), the battle ends in a
  draw.
- The battle screen shows a **turn order forecast** (`turnOrder`): the next
  5 turns at today's speeds, a caster's after its spell lands. Expiring
  modifiers, Quicken, half turns and knockouts can change it.
- Above the commands, a caption keeps the **latest action and its result**
  ("Wolf attacks Warrior — 12", "Geomancer casts Meteor at Slime A — 3 hit,
  Slime A KO") until the next action, so enemy turns aren't missed.
- The player can **pause** (header button, or P / Space; tap the overlay or
  Escape to resume). Leaving the app pauses too, so the battle doesn't carry
  on the moment they return. Open unit details also hold time.
- A **battle speed** toggle (1× / 2×, remembered on the device) speeds up
  gauges and action pauses together. Player turns still wait, so speed
  never rushes a decision; the engine itself is unaffected.

### Stats and modifiers

A fixed set of combat stats: `maxHp`, `maxMp`, `attack`, `magic`,
`defence`, `spirit`, `speed`. Character attributes come later.

A modifier is `{ stat, op: add | mul, value, source, expiresAt? }`.
Effective stat = (base + sum of adds) x product of muls, never below 0.
Statuses and buffs are modifiers. Gear is applied before the battle, the
same way (`libs/rules/core/gear.ts`), so a unit enters with its gear in
its stats.

### Damage

`raw x K / (K + defence) x element x row x random(0.9..1.1)`, at least 1.
Dividing by defence means damage never hits zero and scales smoothly with
player-designed skills. Physical uses attack vs defence, magical uses magic
vs spirit.

While aiming, each unit the action would hit shows its **expected damage**
(`previewDamage`): the formula without the random spread, gold if weak, grey
if resisted, red "KO" if it would empty their HP past any shield. Healing
and status skills show no preview.

### Damage types

Two separate axes:

- **Delivery** decides which stats apply: **physical** (attack vs
  defence; weapons, weapon skills) or **magical** (magic vs spirit;
  spells).
- **Type** decides which resistances apply. Types describe what the
  damage _is_, not who causes it: a Geomancer's hurled rock is magical
  delivery with blunt or impact type; a flaming arrow would be physical
  with fire type.

**One type per hit.** A weapon has one **primary** type for basic
attacks; a skill may strike with another (a sword's thrust is pierce, a
halberd's spike is pierce, a warhammer's pick is pierce). A **halberd**
picks for each hit of its own: it slashes, chops or pierces, whichever
its target takes most from (`Weapon.bestOf`); a skill or collision that
names a type still uses that one.

**Physical types**

| Type   | Typical sources                                  | Identity                                         |
| ------ | ------------------------------------------------ | ------------------------------------------------ |
| Slash  | swords, claws, whips, glaives, scythes           | Strong vs flesh; poor vs armour, stone, bone     |
| Pierce | arrows, spears, fangs, daggers, rapiers, darts   | Strong vs beasts, light armour; poor vs oozes    |
| Chop   | axes, cleavers, halberds, throwing axes          | Splitting blows: strong vs wood, shields, armour |
| Blunt  | maces, clubs, staffs, flails, hammers, fists     | Strong vs armour, bone, stone; poor vs oozes     |
| Impact | siege engines, giants, collisions, falls, blasts | Beyond human scale; strong vs structures         |

Blunt is anything a person swings; impact is beyond human scale: siege,
giants, natural disasters and, later, the Geomancer's earth magic.
**Collisions** (blocked pushes and pulls) and **Shatter** deal impact.

**Magical types**

| Type      | Identity                                              |
| --------- | ----------------------------------------------------- |
| Fire      | Strong vs beasts, plants, oozes                       |
| Cold      | Strong vs reptiles, fire creatures                    |
| Lightning | Strong vs armoured and metal targets                  |
| Acid      | Eats armour                                           |
| Poison    | Living things only (undead, constructs, oozes immune) |
| Holy      | Strong vs undead and demons                           |
| Shadow    | Strong vs holy and celestial creatures                |
| Arcane    | Pure magic, the neutral baseline; rarely resisted     |

Later: **sonic** (instruments, a future Bard) and psychic.

**Drain is not a type** but a property of a hit: heal the attacker by a
share of the damage dealt (the Warlock's Drain is shadow type with
drain). Strikes can drain too.

A strike can name its own **element**, its damage type in place of the
weapon's, and a **magic share**: that share of its power scales with
magic and lands as a magical hit (against spirit), the rest with attack
as a physical one.

A strike can **jump** (`chain: share`): after its hit, the enemy with
the least HP among the eight cells around the target (ties: lowest id;
never an obstacle) takes a strike at that share of the power, against
its own defences (`chain.ts`). A strike can **blink** (`blink`): the
striker first moves to its own front-row cell in the target's column,
which must be empty or its own, and strikes from there past cover
(`blink.ts`). A strike can be **thrown** (`thrown`): it reaches as a
bow does, any column but only the front-most unit in each, whatever the
weapon, and melee rows don't scale it (Throwing Knife, `thrown.ts`). A
strike blinks or charges, not both, a thrown one neither, and both
blinks and jumps need a single target.

A damage spell can jump too (`chain: share`, single target only), and
more than once (`jumps`, default 1): each jump goes from the last one
hit to the weakest around it not hit yet, a magical hit at the chain's
share (Chain Lightning: x0.6, twice). The AI counts every jump, as it
counts a strike's. A damage spell can also **stagger** (`stagger:
share`), as Staggering Thrust does, each victim it doesn't knock out,
and the AI values it the same way; so can a status effect, each living
foe it lands on (Dragon Roar: 15%).
A skill with `frontRow` may only be aimed at the enemy front row
(Thunderclap, Frost Nova and Dragon Roar, row skills).

A **Fire Shield** (`flameShield` status) multiplies its holder's defence
(its `defence` strength, 1.3 by default) and burns every melee attacker
that hits the holder, weapon attack or strike skill, for its amount
(power x the caster's magic, fixed when cast) of its damage type, after
resistances: once per attack, however many shielded units the attack
hits (`flameShield.ts`). Ranged attacks and spells don't set it off.
The Druid's **Thorns** is the same status on an ally, of pierce, with
defence x1. The Frostguard's **Frost Armour** (`frostArmour` status) is
a shield that soaks its amount (power x the caster's magic) before HP,
with defence x1.3 by default, and instead of burning it chills every
melee attacker that hits its holder, as Frost Lance does, even on the
blow that spends the shield. When the shield is spent the whole armour
shatters, defence and all.

A **shapeshift** (`shapeshift` effect, the Druid's **Bear Form**) puts
the caster in a form until it uses the skill again, which is free, or is
knocked out: the form's weapon replaces its own and its base max HP,
attack and defence are multiplied, healing it by the max HP gained. In a
form it uses no other skill. Going back gives up that max HP and as much
HP, never below 1 (`shapeshift.ts`). Bear Form costs half a turn either
way. For how the AI uses a form, see Enemy AI.

**Weapon families** (primary type): swords, glaives, scythes, whips,
claws: slash. Rapiers, daggers, spears, pikes, lances, tridents,
javelins, bows, crossbows, blowguns, darts, firearms: pierce. Axes,
cleavers, halberds, throwing axes: chop. Maces, clubs, staffs, flails,
morning stars, warhammers, mauls, fists, slings, boomerangs, shield
bashes: blunt. Siege engines, explosives, giant blows, falling objects:
impact. Wands, orbs, rods: arcane unless the spell says otherwise. Nets
and bolas deal no damage (control effects).

**Signature effects** (optional, per skill, never automatic):

| Type      | Effect                                         |
| --------- | ---------------------------------------------- |
| Slash     | Bleed: worsening damage over time (Rend)       |
| Pierce    | Puncture: ignores part of defence              |
| Chop      | Sunder: defence down (Sunder)                  |
| Blunt     | Stagger: knocks the target's gauge back        |
| Impact    | Knockback: pushes the target a row             |
| Fire      | Burn: damage over time                         |
| Cold      | Chill: speed down                              |
| Lightning | Interrupt: cancels a delayed cast              |
| Acid      | Corrode: defence down                          |
| Poison    | Poison: damage over time (exists, Viper venom) |

**Resistances** are multipliers per type (2 weak, 1 normal, 0.5
resistant, 0 immune), applied after defence; the AI's expected damage
includes them and hits show WEAK / RESIST tags. They come from **creature
traits**: each trait brings defaults, several traits multiply, and a
creature's own `resistances` override them (`traits.ts`). Any archetype
(class, enemy or summon) may carry its own `resistances`, which its
creatures get and char shows (the Viper is immune to poison).

| Trait     | Defaults                                                      |
| --------- | ------------------------------------------------------------- |
| beast     | pierce x1.5                                                   |
| reptile   | cold x1.5                                                     |
| ooze      | blunt x0.5, pierce x0.5, fire x2, cold x1.5, poison immune    |
| stone     | slash x0.5, pierce x0.5, blunt x1.5, impact x2, poison immune |
| demon     | holy x2, fire x0.5, shadow x0.5                               |
| undead    | holy x2, shadow x0.5, poison immune                           |
| construct | slash x0.5, blunt x1.5, lightning x1.5, poison immune         |
| armoured  | slash/pierce x0.75, chop/blunt/lightning x1.25, acid x1.5     |

**Current content:** Sword, Claws: slash. Spear, Bow, Fangs, Venom
Fangs, Daggers, Talons, Piercing Arrow, Thorns, Crossbow: pierce. Halberd: slash, chop or pierce. Fists, Slam, Hourglass, Rod: blunt. Staff: arcane bolts, blunt up close (Holy Staff, Prayer Staff: holy; Bone Staff: shadow; Storm Staff: lightning; Elemental Staff: fire). Blessed
Blade, Atonement: holy. Grimoire, Drain, Blood Bolt, Shadow Edge, Umbral Sweep, Wither, Soul Harvest, Torment: shadow. Fireball,
Firewall, Firebolt, Fire Shield: fire. Frost Lance, Frost Blade, Frost Nova: cold. Lightning Bolt, Arc Slash, Chain Lightning, Storm Cloud, Thunderclap: lightning. Arcane Blast, Arcane Explosion, Mana Burn, Rebuke, Arcane Wave: arcane. Shatter, Meteor and collisions: impact. Slime: ooze. Wolf,
Giant Spider: beast. Viper: beast + reptile, immune to poison. Imp:
demon. Bone Priest, Skeleton Guard, Skeleton: undead. Stone Golem, Boulder: stone.

### Skills, as data

Started: units have MP; a skill costs MP and is aimed at a **cell**. Its
`target` says where it may be aimed (a living ally, a living enemy, or any
cell) and its `area` which cells it hits around the aimed one.

**Spells and skills.** All of them are called skills, but each is in one
of two categories (`category` on the skill, stated on every content
skill; a content test checks it): a **spell** is worked by magic or the
voice, a **skill** by body, weapon or tools. Silence blocks spells only.
What decides it is the source, not the kind of effect: a strike with
physical damage is a skill (Garrote, Judgment, Fire Arrow) and one with
magic in it a spell (Shadow Edge, Arc Slash); Shadowstep is a skill but
Blink Strike a spell, by what moves the unit; War Cry is a spell, as a
shout can't be raised while silenced, and so is Blood Pact, while
Frenzy, Provoke and Shield Wall are skills. A basic attack is a skill,
whatever its damage type (the Paladin's holy blade). The codex shows
each skill's category.

**Strengths are data.** A status's factors live on the status in the
skill, not in the engine: `dealt` (damage the unit deals, weapons, skills
and the damage over time and bombs it applies), `taken` (damage it takes,
folded into `resistance`), `defence` (multiplies the defence stat) and
`ambush` (a stealth status's first hit). A status that leaves one out
gets its kind's default (`STRENGTH_DEFAULTS` in strengths.ts: Expose taken
1.3, Weaken dealt 0.75, Blessing dealt 1.2 and taken 0.8, Petrify taken
0.5, Stone Skin defence 1.5, Fire Shield and Frost Armour defence 1.3,
stealth ambush 2, Rally healed 1.25). `healed` multiplies the healing the
unit receives, heals and heal over time alike. Statuses multiply. A
strike's `weaken` is the dealt factor it applies, and its `finishBelow`
the finisher threshold. So char can make a lesser Blessing or a deeper
Expose without new code.

- **Provoke** (Guard; the Warrior's until the Guard came): a
  **taunt** status on the Guard itself (240 game time, 5 MP). While it
  lasts, an enemy that singles out a target (a weapon attack, or a skill
  with a `single` area aimed at an enemy) must pick a taunting unit among
  those it could pick: for attacks and strikes, those in reach; for other
  skills, every exposed enemy (every visible one with `ignoreCover`). An
  enemy that can't reach the Guard is free; area skills are free;
  stealth wins over taunt (a hidden taunter binds no one). The AI casts
  it only with allies to cover, and less the more the Guard is hurt.
- **Iron Stance** (Guard): its own defence x2 for 300 game time, 4 MP:
  the Fighter's Brace made stronger. With Provoke it soaks the weapon hits
  it draws; it stacks with Shield Wall.
- **Second Wind** (Guard): heals the Guard by a quarter of its max
  HP, 6 MP. A heal `of` max HP, so it doesn't depend on poor magic; the
  AI casts it only when hurt.
- **Thrust** (Spearman): a strike x1.4 that loses nothing from the middle
  row (`fullFromMiddle`: a melee striker there deals full damage instead
  of x0.75), 4 MP.
- **Spear Wall** (Spearman): a `spearWall` status on itself for 150 game
  time, 6 MP. It faces the enemy columns of the Spearman's own and both
  neighbours. Enemies in the front row there deal x0.75 melee damage
  (`SPEAR_WALL_TAKEN`) to units in the Spearman's row. An enemy that
  steps or charges into, or within, the front and middle rows there
  takes a free spear hit at x0.8 (`SPEAR_WALL_HIT`; a normal weapon hit,
  no MP or gauge) as it arrives, once per move; a charge it knocks out
  ends there. Pushes and pulls, a blink, a teleport and a rescue don't
  count; a hidden mover slips past; a Spearman turned to stone doesn't
  strike. Two walls don't stack: the strongest bearer strikes. It ends
  when the Spearman is knocked out (`spearWall.ts`, `spearHit.ts`). The
  AI counts the hit as danger when it steps or charges, and weighs the
  wall's x0.75 in where it stands; it raises a wall for each melee
  enemy facing it, up to two.
- **Close Ranks** (Spearman): a `closeRanks` status on itself for 240
  game time, 4 MP. Half of each melee hit (a weapon attack or a strike
  that isn't thrown; not spells or ranged hits) on an ally next to it,
  across or along, comes off the Spearman instead (`CLOSE_RANKS_SHARE`).
  The split is of the hit as the ally's defence leaves it. It ends when
  the Spearman is knocked out (`closeRanks.ts`). The AI casts it only
  with an ally next to it, more the frailer that ally is, as it does
  Intercept.
- **Rally** (Spearman): the banner raised, on the `near` area, 5 MP.
  Each ally there gets 20% of a full gauge at once (`hasten` on a status
  effect; not one casting or already ready, and not the Spearman, whose
  gauge its own turn spends), and they and the Spearman receive x1.25
  healing for 150 game time (a `rally` status). The AI counts the gauge
  as the Haste-like gain it is.
- **Piercing Thrust** (Spearman): a strike x0.8 with half the target's
  defence counted (`armourPierce: 0.5`), 5 MP.
- **Lunge** (Duelist): the Duelist steps to its own front-row cell in
  the target's column, which must be empty (or its own), and strikes
  at x0.9 (`blink` on a strike, as Blink Strike), 5 MP.
- **Parry** (Duelist): a **parry** status on itself for 150 game time,
  4 MP. The first melee blow on the Duelist while it lasts, a weapon
  attack (both hands, if the attacker dual wields) or a single-target
  strike that isn't thrown, is parried: the Duelist takes none of it, the
  status ends, and after the blow the Duelist ripostes with a weapon hit
  at x1 (`PARRY_RIPOSTE`; `parry.ts`). Ranged hits, thrown strikes,
  spells, area strikes and damage over time get through and leave the
  Parry up. A Duelist turned to stone doesn't parry. A blow it would
  parry previews as 0, so the AI looks elsewhere; the AI raises a Parry
  (SUPPORT_VALUE) only with an enemy melee fighter in its column or
  either neighbour, and not while one is up.
- **Footwork** (Duelist): its own speed x1.3 for 300 game time, 4 MP.
- **Puncture** (Duelist): a strike x0.9 with half the target's defence
  counted (`armourPierce: 0.5`), 4 MP.
- **Summon Magic Blade** (Enchanter): 8 MP, summons a **Magic Blade** in
  an empty cell of its side: 14 HP, defence and spirit 2, speed 14, a
  melee slash of its own column, a construct. Its attack is x2 the magic
  the Enchanter has when casting (`attackPerMagic: 2`: 34 at level 1
  without gear), so magic gear and buffs sharpen it; it still hits against
  defence. Its gauge starts at 70% (`startGauge: 700`), so it strikes soon
  after it appears. A new one replaces the old.
- **Reinforce Armour** (Enchanter): only on an ally wearing armour, 6 MP.
  For 150 game time the armour gives x2.5 the defence it adds (added up
  over every piece worn; not shields, weapons or jewellery), at least 6
  more, so heavy armour gains the most and a robe something. A battle
  knows it as the unit's `armour`, which only units with gear on have. The
  AI puts it where it spares the most, not twice at once.
- **Mirror Image** (Enchanter): a **mirrorImage** status on an ally or
  itself for 300 game time, 6 MP. The next single-target hit an enemy
  lands on the bearer (a weapon attack with both hands, a strike or a
  damage spell, melee or ranged) strikes the illusion: none of it, nor
  anything it would leave, happens, nothing answers it (Parry included)
  and the status ends (`mirrorImage.ts`). Areas, damage over time, spells
  that only lay an effect and the jumps of a chain get through and leave
  it up. Attackers don't see it: neither the AI nor the damage preview
  counts it.
- **Unravel** (Enchanter): one enemy in sight, past cover, 8 MP: arcane
  damage x0.5 for each harmful effect on it, up to x2.5 (`unravel`), and
  all of them end. It can't be aimed at an enemy with none. The AI takes
  what the lost effects were worth off it, unless it knocks the enemy
  out.
- **Prolong** (Enchanter): one unit in sight, past cover, 6 MP: every
  helpful effect on an ally, or harmful one on an enemy, lasts half its
  remaining time longer (poisons and heals over time tick half as many
  times more, rounded up). An effect can be prolonged once, until it is
  put on afresh; bombs aren't (`prolong.ts`).
- **Enfeeble** (Enchanter): one enemy in sight, past cover, 5 MP: for 150
  game time every hit it deals, weapon, skill or spell, is x0.7 (a
  **weaken** status of its own, "Enfeebled", so it multiplies with other
  weakenings and counts beside them for Unravel; cast again it starts
  afresh).
- **Arcane Edge** (Enchanter): an **arcaneEdge** status on an ally or
  itself for 240 game time, 5 MP. Each attack or strike of the bearer's
  that lands deals arcane damage besides: x0.5 of the magic the Enchanter
  had when casting, against the target's spirit, once per target however
  many weapons or hits land (`arcaneEdge.ts`). Blocked, parried and
  mirrored blows add nothing, nor do executions, ripostes, free hits and
  the jump of a chain. Previews and the AI count it; the AI puts it on
  allies that fight with their weapon and have someone in reach, the
  fastest first and summons last.
- **Brittle Armour** (Enchanter): one enemy in sight, past cover, 5 MP:
  for 150 game time its defence x0.5, then 10 less (`less: 10`), whether it
  wears armour or not. That is the one thing that takes a defence below 0,
  where weapon hits deal more than their full damage: about 30% more
  against the unarmoured and 40% against a golem on map 3. A defence below 0
  counts whole against Armour Pierce and as 0 for Shield Slam. The AI
  values it by what the blows to come would gain, so most on the heavily
  armoured.
- **True Flight** (Enchanter): a **trueFlight** status on an ally or
  itself, only one holding a ranged weapon (a bow, crossbow, staff or
  wand), 5 MP. For 240 game time its weapon's attacks and strikes reach
  past cover and deal x1.2 (its `shots` strength); spells and a staff swung
  up close don't gain. Taunts and hiding still hold. The AI puts it on
  allies that fight with their weapon, more so when cover keeps enemies
  from them.
- **Soul Link** (Enchanter): a **soulLink** status on another ally for 240
  game time, 5 MP. While the Enchanter stands, it takes 40% of all damage
  the ally would take (`SOUL_LINK_SHARE`): hits, spells, damage over time,
  burning ground and bombs, but not an execution. The split is of the
  damage as the ally's defence and resistances leave it, before either's
  shields, and what is passed on isn't passed on again (`soulLink.ts`). It
  can knock the Enchanter out. Attackers don't count on it. The AI casts it
  on an ally worse off than the caster, never on a summon.
- **Summon Sprite** (Summoner): 5 MP, summons a **Sprite** in an empty cell
  of its side: 12 HP, defence 2, spirit 6, speed 12, a ranged arcane hit on
  the front-most enemy of any column, with an attack of x0.6 the magic the
  Summoner has when casting (`attackPerMagic: 0.6`). See
  the three creatures below.
- **Summon Treant** (Summoner): 8 MP, summons a **Treant** in an empty cell
  of its side: 50 HP, attack 10, defence 18, spirit 10, speed 7, a melee
  blunt hit. It always taunts (`taunts` on the summon): enemies that can
  single it out must, as with Provoke. The AI wants one, never two.
- **Summon Dryad** (Summoner): 8 MP, summons a **Dryad** in an empty cell
  of its side: 20 HP, attack 4, defence 3, spirit 8, speed 10. Its magic is
  x0.6 of what the Summoner has when casting (`magicPerMagic: 0.6`), and its
  one skill, **Dewdrop**, heals an ally by x1.0 of it for no MP. The AI
  wants one, and more the worse off its side's most hurt ally is.
- **Three creatures** (Summoner): it keeps three in all, in any mix
  (`total: 3` on each of its summons); a fourth replaces the oldest. Other
  classes' summons keep a limit for each kind.
- **Disarm** (Duelist): a strike x0.6 that knocks the target's
  main-hand weapon away (`leaves: "disarm"`), 5 MP. For 150 game time
  (a harmful **disarm** status, "Disarmed") it fights with **Bare Hands**
  (`BARE_HANDS`: melee, blunt, the front-most unit of its column, x0.3
  weapon power); the off hand keeps what it holds. The weapon comes back
  when the status ends, is cleansed or its holder is knocked out (in a
  form, Bear Form, it is the weapon the unit goes back to;
  `disarm.ts`). A **natural** weapon (`Weapon.natural`: fists, claws,
  fangs, slam, talons, an obstacle's none) can't be knocked away: the
  blow lands but leaves nothing. The AI values a disarm at
  SUPPORT_VALUE, nothing on a natural weapon or one already away.
- **Cleave** (Warrior): a slash strike at x0.7 on **every enemy the
  sword can reach** (the `reach` area: whatever the weapon could attack
  right now, so covered units are safe and the aimed cell only picks the
  swing), 5 MP. Reusable for any weapon: a spear's reach is deeper, a
  bow's covers every column.
- **Mighty Swing** (Warrior): the Fighter's Power Strike grown slow and
  huge: a wind-up (`castTime` 40), then a sword strike at x2.2, 6 MP.
- **Execute** (Warrior, its fifth skill): aimed only at a foe below 20%
  of its max HP (`execute: 0.2` on a strike, see execute.ts), never at a
  boss (`boss` on a unit: jrpg's boss battles set it on their enemies) or
  at one turned to stone, 6 MP. It deals all the HP the foe has left,
  past shields and Mana Shield, so it always kills, except that a
  lifeline (Last Rites) still holds it at 1 HP and immunity to the
  sword's type stops it. The AI values it as a sure knock-out.
- **War Cry** (Warrior): a `self` skill with the row area: the Warrior and
  every ally in its row get attack x1.3 for 300 game time, 5 MP. Weapon
  hits and strikes only; spells use magic.
- **Rend** (Warrior): a sword strike at x0.8 that leaves
  a target it doesn't knock out **bleeding**: slash damage over time,
  0.15 x attack every 30 game time, 5 ticks (`leaves: "bleed"` on a strike, the
  "Bleeding" status in bleed.ts), 5 MP. Each time the bleeding unit
  attacks, uses a skill or moves, every later tick deals half the first
  tick's amount more (`worsens` on a status: 1x, 1.5x, 2x, ...);
  defending and waiting don't worsen it, so holding still is the answer.
  Slash resistance applies (stone and construct take half); Cure removes
  it; a second Rend restarts it at its first amount. The AI values it as
  a damage status, without the worsening; threat counts it as Fire
  Arrow's burn.
- **Shield Wall** (Phalanx): a `self` skill with the **row** area (the
  aimed cell's whole row, on its own side only): the Phalanx and every
  ally in its row get defence x1.5 for 300 game time, 4 MP. It hardens
  the front line against weapons; spells go through spirit and are not
  affected.
- **Intercept** (Phalanx): an **intercept** status on an ally **next to** the
  Phalanx (one cell across or along; `adjacent` on the skill), 150 game
  time, 4 MP. While it lasts and the Phalanx stands, an enemy's
  single-target hit on that ally (a weapon attack, or a strike or damage
  spell with the `single` area) lands on the Phalanx instead, against the
  Phalanx's own defence, row and resistances, and the log says so. Area
  skills, statuses and debuffs still reach the ally. The intercept holds for
  its time even if the two move apart. The AI casts it the more the ally
  is frailer than the Phalanx (HP and defence), and less the more the
  Phalanx is hurt; an AI attacker scores an intercepted-for target as the Phalanx.
- **Shield Bash** (Phalanx): a pike strike at x0.8 that pushes the enemy
  one row back (5 MP); blocked, it crashes for x1.5 impact instead (the
  same rule as other pushes).
- **Set Spears** (Phalanx): a **setSpears** status on itself, 240 game
  time, 5 MP. While it lasts and the Phalanx stands (not turned to
  stone), an enemy with a melee weapon that hits a unit in the Phalanx's
  row (the Phalanx too) from the Phalanx's column or either neighbour
  takes a spear thrust back from it at x0.5 (`SET_SPEARS_HIT`), once per
  attack, after the attack (`setSpears.ts`); the log says "caught by its
  spears". Ranged and thrown hits and spells don't count. The AI values
  it as Spear Wall: SUPPORT_VALUE for each enemy melee fighter in the
  columns it faces, up to two.
- **Push of Pike** (Phalanx): a strike at x0.6 on every enemy in their
  front row (the row area, `frontRow`, as Whirlwind), pushing each one a
  row back, 7 MP; one with no room crashes for x1.5 impact instead.
- **Charge** (Lancer): a spear strike at x1.0 that first runs the Lancer
  to the **front row of its own column** (`advance` on a strike), 6 MP.
  The way there must be clear (no unit, standing or knocked out, in the
  cells ahead) and the Lancer must not be in the front row already. Reach
  and damage count from the front row, so a Lancer pushed or placed back
  hits at the full front-row factor; the preview and the AI see it that
  way. Moving this way is part of the action: no extra half turn.
- **Rescue** (no class for now): pulls an ally **next to** its user out of the
  line, 7 MP. In the ally's column its user takes the middle row and
  the ally the back row behind it; both cells must be free of anyone
  else (a knocked-out body blocks too), and it can't be aimed when the
  two already stand there. Being dragged back halves the ally's gauge.
  It also braces its user (defence x1.3 for 125 game time, about one
  turn of its user; `RESCUE_BRACE`, part of the rescue effect itself), which
  is how it meets "utility pays its way". It pairs with Charge: pull a
  hurt ally back, charge back into the front. It stays defined
  (`rescue`) for a later class. The AI values it only for
  an ally at half HP or less, by how much less damage it takes in the
  back row, how hurt and how much frailer than its user it is; half as
  much for a melee ally, and less the gauge it loses; the brace adds to
  that only when it is already worth it.
- **Expose** (Sage): an **expose** status on one enemy (150 game time,
  8 MP): it takes x1.3 from every damage type (its `taken` strength,
  applied in `resistance`, so previews and the AI see it). Resisted types stay
  resisted, only less so; immune stays immune. It is harmful, so Cure
  removes it.
- **Silence** (Sage): a **silence** status on one enemy (150 game time,
  9 MP): it can't cast spells, only attack, move, defend, wait or use
  skills, and a spell it is in the middle of casting fizzles, so it
  answers Meteor (not Aimed Shot, a skill). Harmful, so Cure removes it.
  Cheap, under a quarter of the Sage's MP, as utility should be. The AI
  values it for a foe with a spell it could cast, and a spell in
  progress as much as that cast is worth to its side.
- **Mana Burn** (Sage): an arcane spell at x0.8 on one enemy that also
  burns 10 of its MP (as much as it has; `burnMp` on a damage effect),
  7 MP. A caster hit by it has fewer skills left; a foe with no MP only
  takes the hit. The AI adds the MP burned, as a share of the foe's MP
  bar, when the foe has skills to spend it on.
- **Rebuke** (Sage): an arcane spell at x1.0 on one enemy, x1.6 if it is
  **empowered**: casting, or with any helpful status (Regen, a shield,
  Provoke's taunt) or helpful modifier (Haste, Iron Stance)
  (`vsEmpowered` on a damage effect, `isEmpowered`), 6 MP. Previews and
  the AI see the bonus. It punishes buffs and casts, as Silence does.
- **Arcane Wave** (Sage): an arcane spell on a whole enemy row (the
  **row** area, enemy side only, so it never hits your own units) whose
  power is **split**: x2 in total, shared evenly by everyone hit, at most
  x1.5 each (`split` on a damage effect). A lone foe takes x1.5, two take
  x1 each, five x0.4 each; boulders in the row count as hit. 10 MP.
  Previews and the AI use the share for the units actually hit; threat
  counts its x2 total.
- **Aimed Shot** (Archer): a bow strike at x1.5 that **ignores cover**
  (`ignoreCover` on the skill), so it reaches any visible enemy, back row
  included, 6 MP. Its job is picking off casters and the wounded behind a
  front line; stealth still hides a unit from it. It **takes aim first**
  (cast time 40, which x1.5 makes up for) and lands on the aimed cell:
  the target can step out of it, be guarded or rescued, or the archer
  knocked out first. It can't be used from the **front row**, where the
  archer is locked in hand-to-hand combat (`notFromFront`), so pulling an
  archer forward (Hook) takes it away.
- **Volley** (Archer): a bow strike at x0.5 on a **3x3** square that
  ignores cover, 8 MP. Aimed past the enemy front row it hits only
  enemies; aimed at the front row it spills onto your own front row, as
  Fireball does. Like Aimed Shot it can't be used from the front row.
- **Pinning Shot** (Archer): a bow strike at x0.7 that **pins** a target
  it doesn't knock out: speed x0.7 for 120 game time (the "Pinned"
  modifier, `leaves: "pin"` on a strike, see pin.ts), 5 MP. A strike
  leaves at most one such mark (`StrikeMark`: pin, ignite, bleed, sunder, garrote, chill or disarm,
  chill the "Chilled" slow of chill.ts, disarm Disarm's bare hands). Pinned stacks with Slow. The AI
  values the pin like a slow, and nothing on a target already pinned.
- **Quick Shot** (Archer): a bow strike at x0.6 that costs only **half a
  turn** (`halfTurn`, as Shadowstep), 3 MP. The AI counts a half-turn
  skill's value double, for the gauge it saves.
- **Fire Arrow** (Archer): a bow strike at x0.8 with the bow's **pierce**
  that sets a target it doesn't knock out **burning**: fire damage over
  time, 0.15 x attack every 30 game time, 5 ticks (`leaves: "ignite"` on a strike,
  the "Burning" status in ignite.ts), 6 MP. Fire resistance applies to
  the burn only. Built into the strike, as the pin is; a second Fire
  Arrow restarts the burn. The AI values the burn as a damage status;
  threat counts it the way a weapon's poison is counted.
- **Heal** (Healer): one living ally, restores power x magic HP, never
  above max.
- **Arcane Blast** (Mage): arcane at x0.9 on one enemy, 5 MP, the first
  **charging** spell (`charge` on a damage effect, see arcaneCharge.ts).
  Each cast gives the caster an Arcane Charge, up to 4; each charge held
  adds +25% power and +1 MP to the next blast, so casting it turn after
  turn ramps up (x1.8 for 9 MP at four). Any other action (attack,
  move, defend, wait, another skill) ends the charges. The MP price
  shown and checked counts the charges (`mpPrice`); unit details name
  them.
- **Mana Shield** (Mage): 4 MP, on itself for 300 game time (the
  `manaShield` status): damage drains its MP instead of its HP, 1 MP per
  2 damage (`MANA_SHIELD_RATIO`), after any shield; once its MP runs out,
  HP takes the rest. The AI's knockout check counts the MP.
- **Evocation** (Mage): 0 MP, spends its turn to regain 25 MP
  (`restoreMp`), not at full MP.
- **Arcane Explosion** (Mage): arcane at x1.0 on a **plus** around any
  cell, 11 MP, the way Fireball hits.
- **Fireball** (Elementalist): any cell, hits a **plus** (the cell and its four
  neighbours). The two grids form one battlefield 5 wide and 6 deep with
  the front rows touching, so a blast aimed at the enemy front row also
  burns your unit standing opposite. Aiming takes two taps: preview the
  area (allies caught in it are flagged), then cast.
- **Meteor** (Geomancer): a **delayed** spell. Any cell, hits a 3x3
  **square** of impact, 20 MP: x2 on the aimed cell and x1.2 on the rest
  of the zone (`edge: 0.6` on a damage effect, power on everyone hit off
  the aimed cell). A skill with a `castTime` is paid for at once, then
  the caster is busy (its gauge waits and shows the cast instead) until the
  impact, which hits whoever stands in the marked zone at that moment, so
  allies can step out. If the caster is knocked out first, it fizzles.
- **Lightning Bolt** (Elementalist): lightning at x0.9 on one enemy and the unit
  right behind it (the **line** area), 10 MP. Constructs and armoured foes
  take more from lightning.
- **Mana Tap** (Mage): pays 10 HP to regain 15 MP, never above max, no MP
  (`restoreMp` effect). Not allowed at full MP. The AI taps only once it
  can't afford any of its other spells; threat ignores it (it is not
  support for allies).
- **Frost Lance** (Elementalist): cold at x1.1 on one enemy that also **chills**
  a target it doesn't knock out: speed x0.85 for 90 game time (the
  "Chilled" modifier, `chill` on a damage effect, see chill.ts), 6 MP.
  Built into the spell, as the pin is; it stacks with Pinned and Slow.
  The AI values the chill at half a slow.
- **Firewall** (Elementalist): its signature, and the first effect on
  the **ground** rather than on a unit (the `ground` effect, see
  ground.ts). Aimed at any enemy cell, empty or not, it sets that whole
  row alight, 10 MP: every 50 game time, 5 times, whoever stands in the
  row then takes fire at 0.3 x the caster's magic (worked out when laid;
  resistances apply). Units that walk in burn too and units that step
  out stop burning; boulders and hidden units burn alike. Each caster
  has one wall: a new cast puts out the old one. It burns on after its
  caster falls. The burning row glows on the grid. The AI values it as
  damage over time on the foes in the row now, at 0.6 of that again
  (some will step out), less what the old wall still had to burn; and a
  unit standing in a fire counts its ticks left as danger when it weighs
  a move (see Movement).
- **Regen** (Healer): the first **effect over time**. One living ally gains
  a status that heals 0.4 x magic every 30 game time, 5 times. Statuses
  tick on game time (haste doesn't stretch them), recasting refreshes
  instead of stacking, and a knockout clears them. Ticks don't pause the
  battle; the unit shows a badge.
- **Raise Boulder / Shatter / Upheaval** (Geomancer): boulders are
  **obstacle** units (40 HP, very high defence and spirit, never act)
  raised in any empty cell on either side, two per Geomancer (a third
  replaces the oldest). They block movement, pushes and teleports, give
  cover to units behind them, can be attacked, vanish when destroyed and
  never decide a battle; ally skills can't target them. Shatter destroys
  one of your boulders and deals impact damage (power 1.2) to everyone in
  the plus around it, friends included. Upheaval heaves any unit or
  boulder one row back (no damage; nothing happens if blocked). The Rod
  deals blunt damage and Shatter impact (boulders are stone: weak to
  impact).
- **Stone Skin** (Geomancer): 6 MP, one ally, a helpful `stoneSkin`
  status for 300 game time: defence x1.5 (its `defence` strength), and pushes and pulls don't move
  it (Upheaval, pushing and pulling strikes). A pushing strike then lands
  as a normal hit, not a crash (`stoneSkin.ts`).
- **Petrify** (Geomancer): 8 MP, one enemy, a harmful `petrify` status
  for 60 game time. Its gauge doesn't fill and it takes no turn; it takes
  x0.5 damage (its `taken` strength, folded into `resistance`). Petrifying breaks a cast in
  progress (the MP stays spent) and takes a unit waiting to act out of
  line; its full gauge brings it back as soon as the stone wears off. It
  can't be quickened. The AI values it by the share of an ally's HP the
  foe's weapon would take in the turns it loses, minus what the caster's
  next blow loses on stone, plus a broken cast (`petrify.ts`).
- **Aegis / Last Rites** (Paladin): all damage (weapons, spells,
  collisions, poison) goes through one function. A **shield** status
  absorbs first (Aegis: 2 x magic, 150 game time, refreshes on recast); a
  **lifeline** status keeps a lethal blow at 1 HP (Last Rites: 120 game time,
  any number of hits). Drain only counts damage that got through. The AI
  knows a shield soaks part of a hit and a unit on a lifeline can't be finished.
  The Blessed Blade deals **holy** damage.
- **Consecrate** (Paladin): 10 MP, a plus of enemies, a harmful holy
  `damage` status (0.25 x magic every 30 game time, 4 ticks): an area
  Curse, counted by the threat estimate as damage over time times the
  plus's reach.
- **Judgment** (Paladin): 6 MP, a single-enemy strike x1.0 (`mend` on
  the strike, see `judgment.ts`). The living ally missing the largest
  share of its max HP (the Paladin included, obstacles not) heals half
  the damage that got through; no one hurt, no heal. The AI values the
  heal on that ally; the threat estimate counts only the strike.
- **Blessing** (Paladin): 6 MP, one ally (the Paladin included), a
  helpful `bless` status for 150 game time; recasting refreshes it. The
  blessed unit deals x1.2 damage and takes x0.8 of every kind (weapons,
  spells, damage over time, bombs): its `dealt` 1.2 and `taken` 0.8
  strengths. Taken is folded into `resistance`, as Expose is; dealt
  multiplies with Weaken's in `dealtFactor`, and a blessed caster's
  damage-over-time statuses and bombs are set x1.2 when applied. The
  Cleric's **Ward** is the same status with `dealt` 1 and `taken` 0.4:
  the ally takes x0.4 of every kind, x0.32 with a Blessing too. A
  blessing can also carry a `speed` strength (default 1), its unit's
  speed times that while it lasts: the Berserker's **Frenzy** is a
  blessing on itself with `dealt` 1.4, `taken` 1.25 and `speed` 1.5.
- **Vanish / Shadowstep** (Rogue): **Stealth** is a timed status (one
  silent tick that just ends it). A stealthed unit can't be picked by
  enemies for weapon attacks or single-target skills (areas and poison
  still hit it; it still covers units behind it). Its first damaging
  action is an **ambush** for x2 (the stealth status's `ambush`
  strength), which ends stealth. Shadowstep is a
  `teleport` effect to any empty cell on its side and a **half-turn**
  skill (gauge drops to half, like Move); it keeps stealth. Skills can
  target `self` only.
- **Poison Blade** (Rogue): 5 MP, self, a helpful `coat` status for 450
  game time. While it lasts, every weapon hit that gets through (plain
  attacks and strike skills) poisons a living, non-boulder target with
  the Viper's venom (0.4 x the Rogue's attack per tick, 5 ticks);
  poisoning again restarts it, never stacks. The AI adds the poison's
  value to the Rogue's strikes while coated; the threat estimate counts
  the coating like a venomous weapon.
- **Smoke Bomb** (Rogue): 5 MP, another ally (not the Rogue), a helpful
  `smoke` status for 100 game time. Enemies can't single it out with
  weapon attacks or single-target skills, as with stealth; area skills
  and damage over time still hit it, and it still covers units behind
  it. Unlike stealth, acting doesn't end it and it gives no ambush.
- **Coup de Grâce** (Rogue): 8 MP, a single-enemy strike x1.0 that hits
  x2.5 against a target below 30% of its max HP (`finisher: 2.5` on the
  strike; `finishBelow` sets the threshold per skill, 30% by default in
  `finisher.ts`). The preview and the AI
  see the finishing hit; the threat estimate counts the base x1.0.
  A strike can instead grow with the target's **missing HP**
  (`wounded: w`): x(1 + w x missing share), x(1 + w) on a target at
  none.
- **Drain / Blood Bolt / Summon Imp** (Warlock): damage effects can
  **drain** (heal the caster by a share of the damage dealt; nothing from
  an immune target). The AI counts a spell's drain as healing the
  caster, as it does a strike's. Skills can cost **HP**, refused unless the caster has
  more HP than the cost. A `summon` effect puts a creature (data) in an
  empty cell on the caster's side, controlled like the caster; one per
  caster, and summoning again replaces the old one (even in its cell). The
  **Imp** (30 HP, fast, melee claws, Firebolt 4 MP) lasts until knocked out
  or replaced. Summons **vanish** when knocked out (no body), don't count
  toward the 5-unit party limit, and don't keep a lost battle going.
- **Curse** (Warlock): 6 MP, one enemy, a harmful shadow `damage` status
  (0.3 x magic per tick, 5 ticks every 30 game time), like poison. The
  threat estimate counts a damage-over-time skill as damage (a quarter of
  its total, as for a poisoning bite), not as a support skill.
- **Sacrifice** (Warlock): 0 MP, aimed at one of the caster's own living
  summons (the Imp). The summon vanishes, the Warlock heals by the HP it
  had left, and gains **Dark Pact** (magic x1.5 for 150 game time, a
  helpful modifier; recasting refreshes it). The AI weighs the healing
  and the boost against the Imp, counted for as much of a summon's worth
  as it has HP left, so it gives up a hurt Imp sooner.
- **Haste / Slow / Quicken** (Chronomancer): Haste and Slow are timed
  speed modifiers (x1.5 for 240 game time, x0.5 for 150) applied by a `modify`
  skill effect; Slow is harmful, so Cure removes it. Quicken (a `gauge`
  effect) fills another ally's gauge so it acts right after this turn;
  not on the caster, a unit already ready, or one that is casting.
- **Time Bomb** (Chronomancer): 10 MP, one enemy, plants a harmful
  `bomb` status worth 1.0 x the caster's magic (fixed when planted). It
  **explodes** when its time runs out (90 game time) or at once when the
  carrier is knocked out, whichever comes first. The blast covers a plus
  around the carrier on the carrier's own side only, the carrier
  included, and hits everyone standing there (boulders too) for its
  amount as arcane damage: resistances apply, spirit doesn't, as with
  other damage over time. The bomb comes off before the blast, so it goes
  off once; a victim the blast knocks out sets off its own bomb in turn.
  Planting again refreshes the timer; Cure removes it unexploded. The AI
  values it as the blast's damage on everyone now around the target.
- **Rewind** (Chronomancer): 10 MP, one living ally (the caster too),
  gives back all the HP it lost since its last turn ended. Every unit
  keeps `rewindHp`, its HP when its last action ended (or the battle
  began, or it was revived); Rewind heals it up to that, never above.
  Refused when the ally has lost no HP since then. HP the ally spent on
  its own turn (Blood Bolt, Mana Tap) is not given back, as the mark is
  taken after the action. The AI values it as a heal of the difference.
- **Cure** (Healer): 5 MP, one living ally, removes every **harmful**
  status (Poison) and keeps helpful ones (Regen). Statuses carry a
  harmful flag, so a cleanse needs no list of what to remove. While
  choosing, allies with a harmful status are highlighted.
- **Revive** (Healer): 20 MP, one knocked-out ally (not a boulder or a
  summon, which vanish), brings it back with 1.5 x magic HP (at least 1)
  and an empty gauge. Aimed at a living ally or an empty cell it is not
  allowed; a delayed revive that finds its ally already up does nothing.
  While choosing, fallen allies are highlighted. The AI values a revive
  above most heals, so enemy healers bring their side back too.
- **Smite** (Healer): a holy spell at x1.2 on one enemy, 6 MP, so the
  Healer has something to do when no one is hurt. No extra rules.

The full shape below is the goal.

```
Skill {
  id, name, description, schemaVersion
  cost:      { mp?, hp?, cooldown? }
  castTime?
  targeting: { side: enemy|ally|self|any, shape, reach: melee|ranged }
  effects:   Effect[]
}
Effect = damage { kind, element, power, stat } | heal { power } | drain
       | revive | applyStatus { status, chance, duration } | removeStatus
       | modify { modifier } | move { push|pull|swap }
```

Skills are built from a fixed set of effect blocks, no scripting. Saved
data is validated and carries a version (`SAVE_VERSION`); a save of any
other version is dropped (see "Saved data" under the roadmap rules).
Not yet: a **power budget** per skill to flag overpowered designs.

### Starting types

The twelve starter classes (`libs/content/starter`, see "Class roster
plan") are the types every module starts from; melee fields them as its
test units (`modules/melee/shared/content.ts`). Monsters use the same
combatant definition plus AI.

### Enemy AI

AI units attack the reachable enemy with the highest **target score**
(done). Each factor is weighted by the unit's `targeting` profile (data, so
char can edit it later):

- **near**: a cost for a far target, up to its weight for the farthest
  and none for the one straight ahead. Distance is columns away plus the
  target's row, as a share of the most there can be (4 + 2). It is a cost
  rather than a bonus so attacks don't crowd out heals and buffs;
- **finish**: the expected hit (the damage formula without the random
  spread) would knock the target out;
- **wounded**: how much HP the target has lost;
- **soft**: how little the target's defence blocks;
- **noise**: seeded randomness, so enemies aren't fully predictable but
  battles still replay exactly.

The default profile is near 1, finish 3, wounded 1, soft 1, noise 0.5:
enemies hit what is close, but a badly hurt unit a little farther off, or
one they can finish anywhere, draws them away. A profile without `near`
takes the default's. The Wolf is a finisher; the Slime is clumsy; the
Viper picks on soft targets.

**Forms** (done, `aiForm.ts`): before anything else, an AI unit with a
shapeshift skill (the Druid's Bear Form) takes its form once it is the
frontmost unit in its column, the battle's start included: no living
unit of its side, boulders too, stands in front of it there. Covered
again (an ally moved, was revived or summoned there), it steps to an
adjacent cell where it is frontmost, the best by position value, if
there is one, and else changes back. In its form it never steps behind
an ally.

**Skills** (done): an AI unit weighs every skill it can afford at every
cell it may aim it, and uses the best one if it beats its best attack.
A skill's worth is summed over everyone it would hit, friend or foe, in
the same units as a target score (a plain attack on a healthy, unarmoured
target is about 1):

- damage (spells, strikes, shatter): the target score scaled by the
  expected damage compared with a plain attack (never below 0, so one
  more foe caught never counts against it), plus the finish bonus;
  against it for allies caught in the area;
- heal: 4 x share of max HP restored x share missing;
- buffs on allies and debuffs on foes: 1 each, nothing if already on;
  damage or healing over time counts at 0.6 of its total;
- cleanse: 1 per harmful status or modifier removed;
- gauge: 1.2 x the share of a full gauge an ally gains (or a foe loses);
- summon: 1.5 (a boulder 0.4) until the limit, on its own side;
- heave: 0.5 for pushing a melee foe back.

Delayed skills count 0.75; the price costs 0.5 x the share of max MP and
2 x the share of current HP. Every option gets the same seeded noise.

**Movement** (done): before acting, an AI unit checks each adjacent empty
cell (and each teleport it can afford). A cell is worth 2 x its best weapon
hit there (as a share of the target's max HP) minus the hits of every foe
that could reach it there (as a share of its own) and minus a ground
burning there (Firewall: its ticks left, as a share of its own max HP),
so it steps out of a fire unless that costs it more offence than it would
burn. Stepping into a Spear Wall adds the free hit's share of its max HP
to the cost of the step. It moves if a cell
beats its own by 0.2 (0.4 for a teleport that takes a whole turn, plus its
price); moving costs half a turn, so it acts again soon. So melee units
step out of the back rows and frail ranged units get out of melee reach.

### Monsters

Melee's own monsters, the world's Slime, Wolf and Viper tuned to melee's
stats, targeting and hand-set threat, with no skills (jrpg's enemies are
under "The world" in The run):

| Monster | Role                                  | Traits         | Notes            | Threat |
| ------- | ------------------------------------- | -------------- | ---------------- | ------ |
| Slime   | Slow, sturdy, clumsy                  | ooze           |                  | 2      |
| Wolf    | Fast finisher                         | beast          |                  | 3      |
| Viper   | Fast, frail; venom bite poisons (DoT) | beast, reptile | immune to poison | 2      |

A weapon can carry an **on-hit status**: the Viper's bite poisons whoever
it wounds (0.4 x attack poison damage every 30 game time, 5 times). Poison
can knock a unit out, refreshes rather than stacks, and doesn't take hold
on a target immune to poison. Statuses say which stat scales them (attack
for venom, magic for Regen).

### Random encounters

Done. `randomEncounter(seed, difficulty)` builds a battle from the existing
types and monsters; the same seed gives the same encounter. The party
stands in each type's `preferredRow` in random columns. Monsters are drawn
until a **threat budget** is spent (Slime 2, Wolf 3, Viper 2; Easy 15,
Normal 22, Hard 27, about 25% more than Normal). At most **two thirds**
of them are **back-liners** (a ranged weapon or a preferred row past the
front; `isBackLiner`): one is drawn only while there are at most two per
front-liner after it, so the first is always a front-liner. A pool with
no front-liner is free. Each monster stands in its `preferredRow`, or
the nearest row with room, in a random column. Budgets are tuned with auto-played battles where both sides use
their skills and move, to about 100% / 90% / 55% party wins; a test keeps
each difficulty in its band. New monsters join the pool
automatically once they have a `threat`.

Designed enemies get an **estimated threat** when a game fields them
(jrpg, at their level; a compiled creature carries none)
(`estimateThreat`): `0.023 x sqrt(offense x durability)`, so twice the
stats all round is twice the threat. Offense is the best of its weapon
(plus a share of on-hit poison) and its affordable damaging skills (times
the foes an area usually catches, less for delayed or expensive ones),
raised by 40% per support skill (up to +160%), times speed. Durability is
max HP raised by defence and spirit and by its resistances, x1.4 if it can
revive. It was fitted to how many copies of a range of monsters the party
beats about half the time on Hard; mixed pools of designed monsters land
in Hard's band, a pool of one big monster less exactly (a copy more or
less is a big step). If every monster costs more than the budget, one of
the cheapest is placed anyway.

After a victory, **Next battle** draws a new encounter (new encounter seed,
same difficulty). After a defeat or draw, **Try again** replays the same
encounter with a new battle seed.

## Open questions

**Knocked-out units.** Decided: bodies stay. A knocked-out unit keeps its
cell for the rest of the battle (so a later Revive can bring it back). It
**blocks movement, teleports and pushes** (a push or pull into a body is a
collision), but never attacks, reach, cover or areas: the unit behind it is
exposed at once, and areas pass over it. Its turn, statuses and any cast
are cleared. Summons and boulders are the exception: they vanish and free
their cell.

Still open:

- Whether a row emptied by knockouts changes anything beyond cover.

## Roadmap rules

- **No new skills for existing classes until there are at least 10
  distinct class archetypes.** Reached with the Geomancer (10 classes):
  new skills for existing classes may now be proposed.
- **At least five unique skills per class.** Every player class gets at
  least five skills that no other class has, mixing roles (a Warrior
  deals damage and tanks). They are added one skill at a time, each
  reviewed first.
- **Saved data.** For now, every save may be invalidated: a run in
  progress (jrpg's and autob's) carries its game's own `SAVE_VERSION`
  (`modules/<game>/shared/save.ts`), and a save of any other version is ignored as
  if there were none. The library a run was dealt also carries
  `LIBRARY_VERSION` (`libs/rules/core/types.ts`), raised when the library
  format changes. Raise it whenever a change makes old saves stale,
  such as a class gaining a skill; saves are never migrated.

### Skill design guidelines

Guidelines for good design, not hard rules: nothing enforces them, and a
skill may break one for a reason worth stating.

- **A buff outlasts its turn.** One that costs a whole turn should last
  long enough to give back more than that turn: 300 game time for a plain
  one on attack, speed or defence, 240 for a stronger one, 150 or less only
  for what is very strong (Ward, Last Rites). autob keeps Haste and Shield
  Wall at 150 (`AUTOB_DURATIONS`), as its price tiers go by them.
- **Utility pays its way.** A skill that neither deals damage nor heals
  should either do something else as well or be cheap: at most a quarter
  of its class's max MP, so it can be cast at least four times a battle
  (the same line threat counts a skill in full at, `FULL_CASTS`).
  Skills that don't follow it yet, to revisit one at a time: Provoke and
  Iron Stance (Guard), War Cry (Warrior),
  Vanish (Rogue), Aegis and Last Rites (Paladin). Each is revisited in
  its own way; there is no general "second effect" to bolt on.

### Class roster plan (12 archetypes)

Existing (12): **Warrior** (melee, front; the front line's attacker, attack 25, defence 15, 14 MP: Cleave hits all in reach, Rend leaves a bleed that worsens as its target acts, War Cry raises its row's attack, Mighty Swing winds up a x2.2 blow, Execute finishes a foe below 20% HP; holding the line is the Guard's), **Archer** (ranged, starts late; Aimed Shot takes aim, ignores cover, not from the front row; Volley rains on a 3x3; Pinning Shot slows its target; Quick Shot costs half a turn; Fire Arrow burns), **Mage**
(a plain arcane damage dealer; Arcane Blast ramps up cast after cast, Arcane Explosion hits a plus, Mana Shield pays for blows in MP, Evocation and Mana Tap refill it), **Healer** (support), **Lancer** (spear: reaches behind the
front unit; Skewer hits a line of two, Hook pulls an enemy forward, Armour Pierce halves defence, Staggering Thrust delays a turn, Weakening Strike makes its target deal less, Charge runs it back into the front row with a strike), **Chronomancer** (time control:
Haste, Slow, and Quicken to give an ally its turn now; Time Bomb explodes on an enemy and its neighbours, Rewind gives an ally back the HP it lost since its last turn), **Warlock** (spends its own HP:
Blood Bolt costs HP, Drain wins it back, Summon Imp puts a player-controlled
Imp on the field, Curse wears an enemy down, Sacrifice gives up the Imp
for HP and a magic boost), **Rogue** (Vanish into stealth, Shadowstep anywhere on its
side, ambush from stealth for x2, Poison Blade poisons its hits, Smoke
Bomb hides an ally, Coup de Grâce finishes the badly hurt), **Paladin** (holy blade; Aegis shields
an ally, Last Rites keeps an ally from being knocked out, Consecrate
burns a crowd with holy damage over time, Judgment heals the most-hurt
ally with its strikes, Blessing makes an ally hit harder and take less), **Geomancer** (blunt
and impact; raises boulders, shatters them on crowds, heaves units back, Stone Skin roots an ally, Petrify
freezes a foe, Meteor crushes a zone after a delay),
**Phalanx** (protector of the line, from the Spearman: heavy and slow,
with a pike over a shield (Strong); Shield Wall hardens its whole row,
Set Spears thrusts back at whoever hits its row in melee, Push of Pike
drives the enemy front row back, Shield Bash knocks an enemy a row back,
Intercept takes the hits meant for an ally next to it),
**Sage** (knowledge and counter-magic, with a
tome of arcane words; Expose makes an enemy take more of everything, Silence stops its spells and breaks its spell casts, Mana Burn burns its MP, Rebuke hits harder the empowered, Arcane Wave splits x2 across a row).

Planned, in rough order (names and kits are proposals):

| Class | Role                            | Signature mechanics        |
| ----- | ------------------------------- | -------------------------- |
| Bard  | Support through songs (on hold) | Channeled party-wide auras |

With more than five classes, random encounters pick a seeded party of up
to five from the roster (kept in roster order) instead of every class.

## Backlog

Ideas to build in small steps, roughly in this order when they fit:

- **Signature effects** for the other types (puncture, stagger,
  knockback, chill, interrupt, corrode) as skills call for them.
- **Sonic** damage type, with a future Bard.
- **Spellbreaker**: a later tier-2 class that fights magic users,
  apart from the Mage, which stays a plain arcane damage dealer.
- **Blocking skills**: as silence blocks spells, effects on movement
  (a root, a bind) may later block skills.
- **Push on spells**: reuse the strike push on a spell (e.g. a blast that
  knocks enemies back).

## char: the codex (`modules/char`)

**Content is code.** All content is written in `libs/content` and
reviewed like any code; char shows it and changes nothing. A library of
four lists, all plain data (types in `libs/rules/core/types.ts`):

- **Skills**: the rules' `Skill` type.
- **Gear**: a kind (`GEAR_KINDS`) and stat bonuses (`add` or `mul`).
  The kinds are weapon and off hand; the armour, head, shoulders, body,
  hands, belt, legs and feet (`ARMOUR_KINDS`); and the jewellery, neck,
  ring and trinket. A character wears one piece of each kind in its slot
  (`GEAR_SLOTS`), and two rings and two trinkets (`ring1`, `ring2`,
  `trinket1`, `trinket2`); a piece goes in the first empty slot of its
  kind (`openSlot`). A weapon also says how it attacks (the rules'
  `Weapon`). Weapons, off-hand pieces and armour can have a **category**
  (`GEAR_CATEGORIES`): sword, axe, mace, dagger, wand, greatsword,
  greataxe, maul, spear, halberd, bow, crossbow or staff; shield or focus;
  for armour its **armour class**, cloth, leather, mail or plate
  (`ARMOUR_CLASSES`). Jewellery has none. A shield has a **block**
  chance.
- **Types**: a class, an enemy type or a summon. Stats at level 1, an unarmed
  attack, traits, an icon, and the skills it has. An enemy's threat is
  not written in: the game that fields it estimates it from the compiled
  character (stats, weapon, skills; jrpg at the enemy's level), so
  stronger stats or better gear mean fewer of it per encounter. The codex
  doesn't show it, as it is a game's number, not the content's.
- **Characters**: a type wearing gear. Characters of a class form a
  party; characters of an enemy type a monster pool. A summon has none: a
  skill puts it in.

**Per-game content** (`libs/content/<game>/`): the catalogue holds every
design; a game's folder picks the archetypes it uses (`select`) and may
replace one with a changed copy to rebalance it for that game alone,
leaving the catalogue as it is. jrpg and autob read their own
(`@jforge/content/jrpg`, `@jforge/content/autob`) when a run starts, so
autob's shop sells only the classes autob picks. A summon a game leaves
out falls back to the creature saved in the skill.
Melee takes its units from the whole catalogue and needs no folder.

**The codex** shows, on tabs, the classes, the class graph (**Paths**),
enemy types, summons, characters, skills and gear, either all of it
(**Everything**) or what one game uses. Each item links to those it
names (a class to its skills, a skill to who knows it and what it puts
in, a summon to the skills that put it in, gear to who wears it). It saves only the tab and the game picked, on this device.
Each list is grouped (classes by their step in the class graph, enemy
types by row, characters by side, skills by whom they aim at, gear by
slot) and shows each type's portrait from `look`. An item's page opens
with its portrait, name and short facts (kind, row, traits,
resistances); its stats are bars against the strongest in the codex, a
character's gear share in a second colour.

**The content knows no levels or progression**: classes, enemy types and
skills are at level 1. How they grow, when skills are unlocked and what
experience is for belong to the game that uses them (jrpg: see **Levels
and growth** under The run). A game's own rules on content stay in the
game (jrpg's growth, talent trees and gear tiers are in `modules/jrpg/shared`);
they move to `libs/rules/<game>/` only when another package needs them,
such as char showing them.

**Class graph** (`libs/rules/core/classGraph.ts`): classes can be linked into a
graph of related classes, where a base class leads to specialisations
(a Warrior to a Paladin or a Battle Mage, a Mage to a Battle Mage or an
Archmage). A class lists the classes it **comes from** (`comesFrom`);
any one of them is enough to reach it, and a class with none is a
**base class**. The links carry no levels, costs or conditions, so the
content knows no progression: a game that uses the graph decides when and
how a character may take a link (jrpg: see section 6 of
[progression.md](progression.md)). Links go forward only and can be any
depth, but never loop; `graphProblems` lists what is wrong (a loop, a
link to itself or to no class) and the content's tests require it empty
in every view. Enemy types take no part. A game's view (`select`) keeps
only the links between the classes it uses (jrpg's and autob's keep the Chronomancer's and Warlock's from the Mage and the Paladin's from the Healer; jrpg's members advance along them, autob ignores them).
The catalogue has the
graph's **base classes**, one per main stat line: **Fighter** (strength:
attack, defence and HP, front row, swords, axes, maces, shields and
leather), **Scout** (agility: speed and attack, middle row,
daggers, swords, bows and leather) and **Scholar** (magic:
magic, spirit and MP, back row, staves, wands, foci and cloth; it is to fork into offensive and defensive
magic). Their stats are close to the starter Warrior, Rogue, and Mage and
Healer. Each has two plain skills (`bases.ts`), weaker than what
tier 1 does with the same idea, both known at level 1 in jrpg:
the Fighter **Power Strike** (3 MP, a strike x1.4) and **Brace** (2 MP,
on itself: defence x1.5 for 300 game time); the Scout **Throwing
Knife** (3 MP, a thrown strike x1.1) and **Focus** (4 MP, on itself:
attack x1.3 for 300); the Scholar **Magic Missile** (4 MP, arcane
magic x0.9 on one exposed foe) and **Mend** (6 MP, heals one ally x1.2
magic, where Heal is x1.6). Each base leads to **tier 1** of broad roles, linked in
the catalogue: Fighter to **Guard** (tank), **Warrior**
(two-handed fighter) and **Spearman**; Scout to **Archer** and
**Duelist** (agile front-line fighter); Scholar to **Mage** (offensive magic), **Healer**, **Enchanter**
(buffs, debuffs and control) and **Summoner**. Tier 1 names stay
generic; specialised names (Guardian, Lancer, Beastmaster, Cleric) are
for **tier 2**, designed one class at a time. The first is the
**Eldritch Knight** (from Warrior and Mage; `eldritchKnight.ts`): a
front-line swordsman of shadow magic, 115 HP, attack 20, magic 14,
shadow resistance x0.5, with **Shadow Edge** (6 MP, a shadow strike
x1.2 that drains 30%), **Umbral Sweep** (10 MP, a shadow wave x0.4, half
from magic, up to x2.5 on the wounded with `wounded: 1.5`) and **Blood
Pact** (2 MP and 15 HP, attack x1.4 for 300 game time). The second is
the **Spellblade** (from Duelist and Mage; `spellblade.ts`): a quick
front-line fencer of fire and lightning, 95 HP, attack 17, magic 16,
speed 14, fire and lightning resistance x0.75, with **Arc Slash** (6 MP,
a lightning strike x1.0, half from magic, that jumps at half power),
**Fire Shield** (7 MP, on itself for 300 game time: defence x1.3, melee
attackers take 0.4 x its magic in fire) and **Blink Strike** (8 MP, a
blinking strike x1.1). The third is the **Ranger** (from Archer;
`ranger.ts`): a back-row bowman with a pet, 92 HP, attack 19,
speed 13, bow, dagger and leather, with **Hunter's Mark** (6 MP, an
expose on one foe past cover for 300 game time: it takes x1.5),
**Piercing Arrow** (7 MP, a strike x0.8 down the aimed column) and
**Release Falcon** (8 MP, summons a Falcon: 18 HP, attack 22, speed 18,
flying talons that strike at full power from its back rows). The fourth
is the **Necromancer** (from Summoner and Enchanter; `necromancer.ts`): a
slow back-row caster of shadow, 85 HP, 40 MP, magic 18, speed 9, shadow
resistance x0.5, with **Raise Skeleton** (9 MP, summons an undead
Skeleton: 60 HP, attack 14, defence 12, speed 8, sword, to hold the
front), **Wither** (6 MP, shadow damage over time on one foe past cover:
0.3 x magic every 50 game time, 5 ticks) and **Soul Harvest** (8 MP,
shadow magic x0.6 on a plus that drains 25%). The fifth is the
**Druid** (from Healer and Guard; `druid.ts`): a middle-row keeper of
one ally at a time, 100 HP, 34 MP, attack 10, magic 15, poison
resistance x0.5, with four skills, all single-target: **Rejuvenation**
(7 MP, heals 0.3 x magic every 50 game time, 8 ticks), **Thorns** (7 MP,
on an ally for 300 game time: melee attackers take 0.5 x the Druid's
magic in pierce), **Barkskin** (6 MP, an ally's defence x1.3 and rooted
for 300 game time) and **Bear Form** (8 MP, half a turn: claws, max HP
x1.5, attack x1.6, defence x1.5 until it changes back). The sixth is the
**Stormcaller** (from Mage and Enchanter; `stormcaller.ts`): a back-row
caster of lightning, 80 HP, 40 MP, magic 19, speed 12, lightning
resistance x0.5, with **Chain Lightning** (9 MP, lightning x1.0 on one
foe that jumps twice at x0.6), **Storm Cloud** (8 MP, lightning damage
over time on a plus: 0.2 x magic every 50 game time, 4 ticks) and
**Thunderclap** (7 MP, lightning x0.6 on the whole enemy front row; each
foe hit loses a quarter of its gauge). The seventh is the **Cleric**
(from Healer and Enchanter; `cleric.ts`): a middle-row priest, 88 HP, 48
MP, magic 17, spirit 19, speed 10, holy resistance x0.5, with six
skills: **Ward** (7 MP, an ally takes x0.4 damage of every type for 150
game time), **Atonement** (7 MP, holy x1.0 on one foe that drains
100%), **Prayer** (10 MP, heals x1.0 on a square of nine cells, foes in
it too), **Grace** (6 MP, heals one ally x1.2), **Rebirth** (16 MP,
revives at 2 x magic) and **Torment** (6 MP, shadow damage over time on
one foe past cover: 0.35 x magic every 50 game time, 6 ticks). The eighth is the **Berserker** (from Guard and
Warrior; `berserker.ts`): a front-line swordsman in leather, 125 HP, 30 MP, attack 24,
defence 12, speed 11, with a two-handed Greatsword (slash), up to leather, and four skills:
**Whirlwind** (6 MP, a strike x0.7 on the whole enemy front row),
**Sunder** (5 MP, a strike x1.0 that **sunders** a survivor: `leaves:
"sunder"`, defence x0.7 for 150 game time, `sunder.ts`; the AI values it
as a harmful modifier, as a pin), **Bloodletting Strike** (6 MP, a strike
x1.2 that drains 30% and leaves a bleed) and **Frenzy** (4 MP, on
itself for 300 game time: deals x1.4, takes x1.25, speed x1.5). The
ninth is the **Assassin** (from Duelist; `assassin.ts`): a
middle-row dagger fighter, 80 HP, 30 MP, attack 22, defence 8, speed
18, with plain Daggers (pierce) and four skills: **Garrote** (6 MP, a
strike x0.3 that leaves a long slash bleed on a survivor: `leaves:
"garrote"`, each of its 10 ticks every 60 game time is 0.1 x attack
plus 1.2% of the target's max HP, so it hurts big foes most; it also
silences for 90 game time, which blocks only spells; `garrote.ts`), **Bleed Out** (5 MP, a strike x0.8 that ends
the target's Garrote and deals all its ticks left at once at x1.5:
`bleedOut: 1.5`; not a hit, so it sets off nothing a hit does, such as
a coated blade's poison), **Assassinate** (8 MP, blinks past cover and
strikes x1.0, x3 below 30% HP) and **Dual Strike** (3 MP, two strikes
x0.6, one with each hand: `hits: 2`). A status's `maxHpShare` adds that
share of its target's max HP to each tick; the AI and the damage
preview count it, Dual Strike's every hit and Bleed Out's burst; the
power estimate counts the hits but not the share of max HP, which
depends on the target. The tenth is the **Frostguard** (from Guard
and Mage; `frostguard.ts`): a front-row phalanx of ice, 135 HP, 30 MP,
attack 15, magic 12, defence 22, speed 8, with a Frost Blade (cold) and
three skills: **Freezing Strike** (5 MP, a skill: a strike x1.0 that
chills: `leaves: "chill"`; the AI values the chill at half a slow, as
Frost Lance's), **Frost Armour** (8 MP, a spell, on itself for 300 game
time: a shield of 2.5 x magic, defence x1.3, chills melee attackers,
shatters with its shield) and **Frost Nova** (8 MP, a spell: cold x0.7
on the whole enemy front row). The eleventh is the **Monk** (from
Guard and Duelist; `monk.ts`): an unarmed front-row fighter, 105 HP,
20 MP, attack 13, defence 13, speed 15, with Fists (blunt) in both
hands (`Archetype.offHand`, and Dual Wield): each fist hits with attack
plus half of speed (`Weapon.speedShare`), the first at a one-hander's
power and the second at an off hand's, together x1, so its attack was
lowered from 20 to keep its damage; no weapon
gear and five skills, all skills and no spells, so silence never stops
it: **Hundred Fists** (5 MP, four strikes x0.35 on one foe: `hits: 4`),
**Koppo Strike** (5 MP, a strike x1.1 that ignores half of defence),
**Flying Kick** (6 MP, blinks to its own front-row cell in the target's
column, as Assassinate does, and kicks past cover x1.0, pushing the
target back a row), **Meditate** (4 MP, on itself for 300 game time:
deals x1.3) and **Golden Bell** (4 MP, on itself for 300 game time:
takes x0.7, speed x0.8). The twelfth is the **Elementalist** (from
Mage; `elementalist.ts`): the master of fire, cold and lightning, back
row, 76 HP, 55 MP, magic 21, with an Elemental Staff (fire). It holds the
elemental spells the Mage gave up for arcane ones, **Fireball**, **Frost
Lance** and **Lightning Bolt**, and its signature, **Firewall**, which
sets an enemy row alight (below). The thirteenth is the **Dragoon**
(from Spearman and Duelist; `dragoon.ts`): a front-row lancer of
dragons, 110 HP, 30 MP, attack 22, defence 14, speed 14, with a Dragon
Lance (pierce), spears, halberds, up to mail, and three skills:
**Lancet** (6 MP, a strike x1.0 that steals 5 MP: `stealMp: 5`, see
`steal.ts`; the target loses as much as it has, up to 5, and the
Dragoon gains what it took, up to its max MP; the AI values the loss as
a burn and the gain against the Dragoon's own MP bar), **Dragon
Breath** (7 MP, fire x1.1 on the target and the unit behind it) and its
signature, **Dragon Roar** (7 MP, on the whole enemy front row: Cowed,
deals x0.8 for 300 game time, and staggers 15%: `stagger` on a status
effect). Tier 1's Warrior, Archer, Mage and Healer are
the starter classes of those names, with their skills (below). The
**Guard** (from the Fighter; `guard.ts`) is the front line's wall,
130 HP, 14 MP, attack 16, defence 24, speed 8, with a sword, swords,
axes, maces, shields and up to plate, and five skills: **Iron Stance**, **Provoke**
and **Second Wind** (the Warrior's until now, below), **Heavy Blow** (5
MP, a strike x1.5: the Fighter's Power Strike made stronger) and **Shield
Slam** (5 MP, a strike x1.0 that counts the Guard's defence instead of
its attack, `byDefence`, and knocks 1% of a full gauge off the target
per point of defence, up to half, `staggerPerDefence: 0.01` and
`DEFENCE_STAGGER_MAX`; Iron Stance makes it hit and stagger harder).
The **Spearman** (from the Fighter; `spearman.ts`) is the foot soldier
with a spear and the company's banner, 105 HP, 16 MP, attack 20, defence
14, speed 11, with spears, halberds and up to mail. Its skills are
stronger than the Fighter's and lesser than those of the classes that
come from it: **Thrust**, **Spear Wall**, **Rally**, **Close Ranks** and
**Piercing Thrust** (above). The **Duelist** (from the Scout;
`duelist.ts`) is the fencer of the front row, 90 HP, 16 MP, attack 21,
defence 11, speed 16, with a plain one-handed sword, swords and up to
leather, and no Dual Wield: **Lunge**, **Parry**, **Footwork**,
**Puncture** and **Disarm** (above). The **Enchanter** (from the Scholar;
`enchanter.ts`) fights through what it lays on others from the back row,
75 HP, 55 MP, magic 17, defence 8, spirit 19, speed 12, with staves,
wands, foci and cloth: **Summon Magic Blade**, **Reinforce Armour**,
**Mirror Image**, **Unravel**, **Prolong**, **Enfeeble**,
**Arcane Edge**, **Brittle Armour**, **True Flight** and **Soul Link** (above). The
**Summoner** (from the Scholar; `summoner.ts`) is frail itself, 78 HP,
50 MP, magic 20, defence 7, speed 10, and fights with creatures from the
back row, with staves, wands, foci and cloth. It has its first skills,
**Summon Sprite**, **Summon Treant** and **Summon Dryad** (above), and is in no game until it has more.
Two tier-2 classes have no skills yet either and are in no game
yet: the **Thief** (from the Duelist: daggers, Dual Wield, 78 HP, speed 17) and the **Hunter** (from the Archer: bows and five more weapons,
92 HP, 24 MP; it is to fight with a pet). The other eight starter classes are in tier 2, with
their starter stats and skills until each gets its own pass: the
**Lancer** and the **Phalanx** from the Spearman, the **Paladin** from the Guard and the Healer, the
**Rogue** from the Duelist, the **Sage** from the Enchanter, the
**Chronomancer** from the Mage and the Enchanter, the **Warlock** from
the Mage and the Summoner and the **Geomancer** from the Summoner and
the Mage. The three bases, the Guard, the Spearman, the Duelist, the Enchanter and the thirteen designed
tier-2 classes are in jrpg, each with a hero (`CLASS_HEROES` in
`classes.ts`, `hero-fighter`, ...: Gareth, Linnet and Pip; Ulric, Corwin, Valen and Linnea; Thorne, Selka, Rook, Morwen,
Elowen, Tavish, Seraphine, Grimm, Nyx, Halvard, Jun, Ember and Draven)
in basic armour; melee uses them as before.

**Paths** shows the graph as a table with merged cells, a column per
**tier**, a class's depth: the base classes (tier 0), then Tier 1, Tier 2
and so on, each class one tier after the deepest class it comes from. A
row is a path from a base class to a class nothing comes from, and a
class's cell spans every path through it. A class from two classes is on
a row under each, noting the other ("also from ..."); a path that skips
a tier leaves that cell empty. Classes not in the graph are listed apart. A
game can use the classes alone, as autob does, or the classes and
the graph, as jrpg does.

**Stand-ins for a source's skills** (a design rule, not checked): a
character that takes a link starts fresh with the new class's skills, so
a class that can be reached should have skills that stand in, roughly,
for its source's key ones (a Paladin a cover and a strike like a
Warrior's).

**Gear restrictions** (`canUse`, `canWear` in `libs/rules/core/gear.ts`): a type
can list the categories it is **proficient** with. Its characters can use
gear of those categories and gear with no category; a type without a list
uses anything. Armour comes in four **armour classes**, from lightest to
heaviest cloth, leather, mail and plate (`ARMOUR_CLASSES`). A type names
its heaviest, which covers the lighter ones too, so a Rogue (leather)
wears leather or cloth and a Guard (plate) wears anything. Each class's
armour:

| Wears up to | Classes                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Plate       | Paladin, Guard, Frostguard, Warrior, Eldritch Knight                                                                                    |
| Mail        | Lancer, Spearman, Phalanx, Dragoon                                                                                                      |
| Leather     | Archer, Rogue, Healer, Warlock, Geomancer, Berserker, Monk, Assassin, Ranger, Spellblade, Druid, Fighter, Thief, Scout, Duelist, Hunter |
| Cloth       | Mage, Chronomancer, Sage, Cleric, Scholar, Elementalist, Necromancer, Stormcaller, Enchanter, Summoner                                  |

Each armour class has its own character: plate gives the most defence
and its body piece slows (x0.9), mail less of both (x0.95), leather some
defence, HP or speed, cloth spirit, MP and magic. Gear a character can't use is worn in name only:
`equippedGear` leaves it out, so it adds no stats and no weapon, and the
codex marks it "(can't use)".

**Hands** (`wornGear`, `characterHands` in `libs/rules/core`): a
character has a main hand (the weapon slot) and an off hand (a shield,
a focus or, for some classes, a second weapon). Greatswords, greataxes,
mauls, spears, halberds, bows, crossbows and staves are **two-handed**
(`TWO_HANDED`): with one in the main hand the off hand is empty. A
two-hander hits at today's damage (x1); a one-handed weapon hits at
x1/1.75 (`ONE_HANDED_POWER`, about 0.57), which a shield, a focus or a
second weapon makes up for. With the main hand empty the class's own
weapon is its whole kit, at full damage, and the off hand counts for
nothing, so a class with no gear (autob's house units) hits as before
and taking a weapon off never pays.

**Passives** (`Archetype.passives`, `PASSIVE_NAMES`):

- **Dual Wield** (Thief, Rogue, Assassin, Spellblade): a
  one-handed weapon may go in the off hand. It hits after the main hand,
  on the same target, at 0.75 of a one-hander (`OFF_HAND_POWER`, about
  0.43), with its own damage type and on-hit effects; a target that falls
  to the first hit is not hit again. Main and off hand together make x1.
- **Strong** (Phalanx): a two-handed weapon counts as one-handed, at
  `ONE_HANDED_POWER`, so a shield fits beside a spear.

**Shields** (`Gear.block`): a chance to **block** a physical weapon hit
outright (a basic attack, either hand, or the weapon part of a strike):
no damage and no on-hit effects, a "Block" float, and the magic share of
a strike still lands. Spells, poison and collisions are never blocked.
The Traveller's Buckler blocks 43% (`SHIELD_BLOCK`), the Kite Shield 50%
and the Tower Shield 60%; jrpg's tiers add 5% each, up to 75%
(`MAX_BLOCK`). Threat counts a block as durability (x1 / (1 − block/2)).

**Weapon types by class** (designed classes): Berserker and Eldritch
Knight use any melee weapon (`MELEE_WEAPONS`) and no shield, the
Spellblade only swords and daggers (with Dual Wield), the Cleric only a
staff; the Monk's fists are its weapon and it uses none.

**Skill checks** (`libs/rules/core/skills.ts`): `effectSummary` says
what a skill does in words, as the codex shows it, and `skillProblems`
checks every kind (power above 0, a duration, a gauge share, a summon's
type, which must be a summon); the content's tests require it empty for
every skill.

**Summons are their own kind**: a creature a skill puts in is a
**summon** (`kind: "summon"`), not an enemy type, even when one shares
an enemy's name (the Warlock's Imp and the world's Imp are two designs).
A summon has no characters, so it is in neither the party nor a monster
pool: jrpg and autob never meet one as an enemy. A summon skill names
its summon, saved on the effect as its `source`. The creature is
compiled from it then, and again whenever the roster is compiled, so
changes to the summon reach it; if a game leaves the summon out, the
creature saved on the skill is used. A creature's own summons are
compiled one step deep (`SUMMON_DEPTH` 2), so one that summons itself
still compiles. Melee's Imp and boulder are summons (`summon-imp`,
`summon-boulder`, with melee's stats; an archetype can be an
`obstacle`), and Summon Imp and Raise Boulder point at them.

**Ids say what a thing is**: enemy types start with `enemy-`, summons
with `summon-`, gear with its kind: `weapon-`, `offhand-`, `armour-` for
armour and `accessory-` for jewellery; tiers add `+1`, `+2` and so on. Classes are
`class-…` and heroes `hero-…`. A catalogue test checks the prefixes of
classes, enemy types, summons and gear. Skills keep their starter ids for now, but Summon Imp is
`skill-summon-imp`, apart from the summon it puts in.

**The starter classes** (`libs/content/catalogue/classes.ts`): the twelve
starter classes (`starter/`, a file per class with its skills and
summons, and `weapons.ts`) are classes
of the catalogue (`class-warrior`, ...), so each can be geared and used
by jrpg and autob. Melee has no classes of its own: it instantiates
these as test units for the battle engine
(`modules/melee/shared/content.ts`), and tunes its Slime, Wolf and Viper
(the world's designs) to its own stats, targeting and threat, without
the skills jrpg gives them.
Their proficiencies (`STARTER_PROFICIENCIES`) include their own weapon's
category:

| Class                    | Weapons and off hand                   | Armour up to | Passive    |
| ------------------------ | -------------------------------------- | ------------ | ---------- |
| Warrior                  | greatsword, greataxe, maul, sword, axe | plate        |            |
| Lancer                   | spear, halberd, sword                  | mail         |            |
| Paladin                  | sword, mace, shield                    | plate        |            |
| Archer                   | bow, crossbow, dagger                  | leather      |            |
| Rogue                    | dagger, sword                          | leather      | Dual Wield |
| Mage, Chronomancer, Sage | staff, wand, focus                     | cloth        |            |
| Healer                   | staff                                  | leather      |            |
| Warlock                  | staff, wand, focus, dagger             | leather      |            |
| Geomancer                | staff, wand, focus                     | leather      |            |
| Phalanx                  | any melee weapon, shield               | mail         | Strong     |

**Heroes and basic gear**: with the classes come a named hero of each
(`hero-warrior`, ...: Brann, Isolde, Vex, Tamsin, Orrin, Hale, Wren,
Cade, Sable, Lucan, Aldric, Mira) and basic gear: each class's own weapon as a piece
(`weapon-warrior`, "Warrior's Greatsword", +3 to the class's best of
attack, magic and spirit, of the category its kit names in `CLASS_KITS`),
three off-hand pieces (Traveller's Buckler, a shield blocking 43%;
Traveller's Focus, +2 magic; Traveller's Dagger, +1 attack) and an
body armour of cloth, leather and mail (Traveller's
Robe, Jerkin and Mail: `armour-travellers-robe`, `-jerkin`, `-mail`;
the Mail +5 defence and +8 HP). Basic gear is body armour only: the
other armour and the jewellery come from finds. Basic gear has no drawbacks. `starterKit` fills a character's
empty slots with it: their class's weapon, the off hand its kit names
(a buckler for sword or spear and board, a second dagger or a dagger
beside a sword for the dual wielders, a focus beside a caster's wand),
and the robe if the
class's magic beats its attack, the heaviest armour the class can wear
if not (designed classes get armour only). Every hero starts in their
kit.

**Stats**: the stats before gear (the type's own, or what a game passes
in, such as jrpg's levelled stats), then gear the way melee applies
modifiers: `(stat + adds) x muls`, rounded.

## The run (`modules/jrpg`)

**The screens** (`src/App.tsx`) come in turn, one thing at a time:

    start -> map -> encounter -> map -> ... -> final battle
                                                    |
             next level's map <- departing <- town square <-> buildings

- **Map**: the level's map, the ways on and, folded, the party. Picking a
  way goes to its stop.
- **Encounter**: a find, or the preparation for a battle: the enemies, the
  formation and Fight. A step back shows the map again.
- **Battle**, then **victory**: what it paid and who can level up in town.
  A lost battle leads to the map, where the run ends, and to the start.
- **Town**: the square, with a building for each thing to do there.

Jrpg is a run through **levels**, each a **map** generated from the run's
seed (`shared/level.ts`, pure like the engine; `run.ts` holds the run,
`battles.ts` its fights, `finds.ts` its finds): 5, 7, 9 and 11 rows of
stops on the first four maps and 12 to 15 from then on,
travelled first to last. The first and last row have one stop; the rows
between have two or three, on up to three lanes. A stop's roads lead to
the stops of the next row on its own or a neighbouring lane, and every
stop has a road in and a road on. After each encounter the party stands
at the roadside and picks one of the stops its road leads to (with one
way on, it walks straight there). The map shows every stop, so a route
can be planned.

- **Battle**: the battle screen (`@jforge/battle/screen`). The first
  third of the rows are Easy, the rest Normal. Past the middle some battle
  rows have an **elite** on one lane (Hard, enemies 2 levels above the map's; at
  least one row does, but for the short first maps), and the last stop is the **final battle** (Hard, 3 levels
  up). Each battle fields a **pack** of 1 to 3 kinds of enemy drawn from
  the pool by its seed; the first is a front-liner when the pool has one,
  so the back-liner share (see Random encounters) leaves room for more
  than one. Winning gives every member experience and the party gold, by the map and
  the battle's difficulty (see Scaling), elites and the final battle paying
  double gold. Gold is all that battles drop for now: no gear and no
  consumables. Losing or drawing **ends the
  run**. The party can **retreat** to the preparation (to change formation, say) until
  it gives its first command; from then on the fight is won or the run is
  over: giving up loses, and a reload opens the same
  battle from its start. An encounter is always fought with the same
  battle seed, so coming back never rerolls its luck. Starting a battle
  over is allowed (the ↺ button, once the party has acted).
- **Ally**: a traveller who isn't in the party offers to join, at the
  map's level, with a class as far along the class graph as the map expects
  (see section 6 of [progression.md](progression.md)) and the catalogue's
  `starterKit` in their empty slots, at the map's tier.
  The party holds five; when it is full the recruit can take a member's
  place, standing where they stood, and the one who leaves puts their gear
  in the bag.
- **Gear**: three different pieces; take one, into the bag, to put on in
  town.
- **Training**: one member gains the experience of one level.

Up to six rows offer **finds** (never two such rows running): a different
find on each lane, sometimes with a battle on one of them. Finds are
dealt so that an ally, gear and training all come up before any repeats.
Each of the short first maps has an ally in its first row of finds.
A cleared level leads to a town, and the town to the next, deeper level.

**The town** (`shared/town.ts`, `src/TownScreen.tsx`) is where the party
gets ready, going from the square into its buildings, and the only place it can: on the road, experience, gold and
gear only gather, and levels, gear and skills are locked.

- **Training hall**, levels: each member spends their experience on every level it pays
  for (`levelUp`).
- **Training hall**, classes (`shared/paths.ts`): from levels 5 and 10 a
  member can take on a class theirs leads to, for good; its skills replace
  the old ones, and every talent point comes back to spend on them.
- **Training hall**, talents (`shared/talents.ts`, `src/SkillTree.tsx`): each
  level brings a point, spent in the class's talent tree on unlocking a
  skill or improving one (`spendPoint`).
- **Training hall**, skills (`shared/loadout.ts`): a member takes at most four of the
  skills they know into battle (`MAX_SKILLS`), the first four unlocked
  until the player chooses. A newly unlocked skill fills a free place.
- **Inn**: gear is swapped with the bag. Each slot offers only bag gear that
  fits and the member's class can use; `changeGear` refuses the rest.
- **Blacksmith** and **Outfitter** (`shared/shopStock.ts`): four different
  pieces of gear each (`SHOP_GEAR`), weapons and off-hand pieces at the
  one, armour, jewellery and trinkets at the other, of the tiers found on the level just cleared, each of use
  to someone in the party. The stock is fixed by the run's seed and depth.
  Plain gear costs 25 to 60 gold by kind (`GEAR_PRICE`) and as much again
  per tier; both shops buy any piece in the bag for half its price
  (`SELL_SHARE`). A piece can be put on as it is bought (`buyAndWear`):
  the player picks who wears it, and what they take off goes in the bag.
- **Apothecary**, consumables (`@jforge/content/jrpg/items.ts`,
  `shared/items.ts`): it always has all five, for their price times the map's price level. The
  party shares them, sets out with two Healing Potions (`START_ITEMS`) and
  carries at most three of each (`MAX_ITEMS`). They
  are used in battle (see below); a battle started over gives back what
  it used.

  | Item            | Price | Does                                                              |
  | --------------- | ----- | ----------------------------------------------------------------- |
  | Healing Potion  | 25    | Heals an ally by 40% of their max HP                              |
  | Ether           | 35    | The user regains 20 MP, +8% per party level                       |
  | Phoenix Feather | 60    | Brings a fallen ally back with 40% of their max HP                |
  | Fire Flask      | 30    | 26 fire damage, +8% per party level, on a cell and its neighbours |
  | Antidote        | 15    | Rids an ally of harmful statuses and debuffs                      |

**Items in battle** (`libs/battle/engine/items.ts`): a battle may be set
up with items (`BattleSetup.items`), each a skill and a count. A member
uses one from the Item tab for a full turn; it does what its skill does,
for no MP, whoever uses it: its numbers are shares of max HP or flat, never
the user's magic. Summons, enemies and members in a form use none, and
neither does the AI. Items don't count toward threat, so enemies don't
answer them. A battle without items (melee's) shows no Item tab.

**Formation** (`shared/formation.ts`): the preparation for a battle shows the
field: the enemies where they will stand and the party, which the player
arranges (tap a member, then a cell; an occupied cell swaps). Unplaced
members stand in their class's preferred row, filling from the middle.
The formation is kept for the rest of the run and locked once the party
has acted in a battle.

**The world**: the run plays with jrpg's content (`@jforge/content/jrpg`),
copied when the run starts so later changes don't break it. Besides the starter classes and heroes, jrpg picks the world's content from the
catalogue (`libs/content/catalogue/world.ts`): 12 enemy types
and 61 pieces of gear, each weapon, off-hand piece and armour with a
category (one-handed and two-handed weapons of each kind, a halberd (Bardiche) and a Heavy Crossbow, the Kite and
Tower Shields, and two foci, Seer's Orb and Black Tome, so every class
has finds; a piece of each armour class for every armour kind, and
three more body pieces; three amulets, four rings and five trinkets); the catalogue provides the heroes and their
basic gear, which finds and shops leave out. The names of travellers
(`TRAVELLER_NAMES`) are in `@jforge/content/jrpg`. Gear comes in **tiers** without end
(`shared/world.ts`: plain,
Fine, Superior, Masterwork: each adds half again to what the piece adds);
finds are of the map's tier (see Scaling), with some luck one or two
better. Past Masterwork the names count on: Masterwork +1, +2... A run's
library holds only the tiers its map can offer and those of the gear the
party has (`withGearTiers`).

| Enemy          | Row    | Traits         | Skills                       |
| -------------- | ------ | -------------- | ---------------------------- |
| Wolf           | front  | beast          | Rend                         |
| Slime          | front  | ooze           | Regrow (Regen on itself)     |
| Viper          | front  | beast, reptile | Weakening Strike             |
| Bandit Archer  | back   |                | Aimed Shot                   |
| Hedge Witch    | back   |                | Firebolt, Slow, Fireball     |
| Bone Priest    | back   | undead         | Heal, Regen, Revive          |
| Stone Golem    | front  | stone          | Shield Bash                  |
| Imp            | middle | demon          | Firebolt                     |
| Raider         | front  |                | Skewer                       |
| Skeleton Guard | front  | undead         | Shield Wall                  |
| Giant Spider   | middle | beast          | Pinning Web (a pinning bite) |
| Cultist        | back   |                | Curse                        |

The world's own skills (Regrow, Pinning Web) are in `world.ts`; the
others are the starter skills. The world's Imp enemy is not the
Warlock's Imp summon.

**Who sets out**: the hero of each base class (`BASE_CLASSES`), Gareth,
Linnet and Pip, at level 1 (`START_LEVEL`). The other heroes can be met as
allies. In town, from level 5 and again from level 10, a member can take on
a class their own leads to (`shared/paths.ts`, section 6 of
[progression.md](progression.md)).

**Levels and growth** (`shared/progression.ts`, `growth.ts`,
`talents.ts`, `improve.ts`): jrpg owns them; the content is level 1.

- **Party levels**: a run keeps each member's level (1 to 100) and
  experience. A level costs `100 x level` and is gained in town, where
  `gainXp` levels up as often as the experience pays for.
- **Stat growth** (`STAT_GROWTH`): one table, a row per class and enemy
  type, of what each level above 1 adds to each stat:
  `round(base + growth x (level - 1))`, before gear. The classes and their creatures grow 8% of their level-1 stats per level (speed 2%); the
  world's enemies have their own rows. A designed type with no row grows
  by those same shares.
- **Skill growth** (`SKILL_GROWTH`): one table, a row per skill, of what
  each level of the caster above 1 adds to any of the skill's numbers (by
  path: power, a status's power or ticks, MP cost, ...). Every row is empty for now: a skill nobody improves grows only through the caster's stats, so a level-5
  Hedge Witch's Fireball does more than a level-1 one through her magic.
- **Summons** match their summoner's level, grown by their summon's
  row.
- **Talent trees** (`TALENT_TREES`): each class has a tree of its skills,
  two of them known at level 1. Every level after brings a point, which
  unlocks a skill or improves one by a skill level, a tenth stronger each,
  up to 10; four of them go into battle (see The town). When a class gains
  a skill, it gets a place in the tree in the same change. A class with no
  tree, and every enemy, knows all its skills. The rules are in
  [progression.md](progression.md) §3.

**Scaling** (`shared/scaling.ts`): a run has no last map, and every number
that grows goes by the map, never by the party: enemies don't answer a
party's levels, classes or gear, so being ahead of the map pays.

- **Map level** (`mapLevel`): 1, 3, 5, 7, 9, then one more a map, so 100
  at map 96. Enemies have it, elites 2 and the final battle 3 more, and
  go on past 100, where the party stops.
- **Experience** (`battleXp`): a map's battles pay the levels up to the
  next map's. A member past the next map's level gains 10% less per level,
  nothing from ten on; one behind the map 10% more, at most double
  (`xpShare`). Training is always a full level.
- **Numbers** (`threatBudget`): the enemies' threat is a share (Easy 0.6,
  Normal 0.97, Hard 1.02) of that of as many base-class members as the map expects
  (`expectedParty`: 3.3, 3.8, 4.25 and 4.7 on the first maps, then five;
  never the party's own size) in basic gear at the map's level, with a fixed copy of their skills
  (`YARDSTICK_SKILLS`), times the map's `toughness`, which keeps rising. At most ten
  enemies stand in a battle (`MAX_ENEMIES`); if the budget pays for more,
  they are of a higher level instead. Healers, enemies that hurt from
  afar and the Raider cost more than their threat (`threatCost.ts`).
- **Gear tier** (`mapTier`): one better a map up to Masterwork on map 4,
  then one every five maps. Prices and gold rise with it alike
  (`priceLevel`), so a battle's gold always buys as much.

Auto-played parties win about 87% of the first map's Normal battles, 81%
on map 20, 65% on map 50 and 51% on map 100 (every battle counted, not only
those of parties that got that far); a test keeps the first map in its
bands. The run is saved in the browser after every
encounter, with `SAVE_VERSION`; a run of another version is dropped.

Still to come: IndexedDB or cloud saves.

## The autobattler (`modules/autob`)

Autob is a single-player autobattler: a run of `ROUNDS` (30) rounds
against the house's teams, after TFT's shop, gold and board and in the
manner of a solo trial against the house. It reuses only units: its
content's classes (stats, weapon, skills) and what they summon; it has
no enemy types. Its board and fights are its own; **it imports nothing
of melee or battle**, and neither is changed for it: its own position,
defence constant and random. autob has no threat or
aggro. The rules are pure functions in `shared/` (`run.ts` the run,
`fight.ts` the engine, with `fighter.ts`, `fightWork.ts` and
`fightSkills.ts`).

**Characters, units and stars** (`units.ts`). At the start of a run autob
makes a **character** of each class of the run's library (the classes
autob picks, `@jforge/content/autob`), wearing nothing (gear is put on
during the run, see **Gear**); the library and the characters are copied into the run so later
changes can't break it. The shop sells the characters and the house's
teams are made of them. A bought copy is a 1★ unit of a character; three
of one at the same star merge at once into one a star higher, up to 3★,
keeping the place of the first (board before bench). Stars multiply max
HP, attack and magic by 1 / 1.8 / 3.24; **units grow stronger only by
their stars** (or a class's or skill's own mechanic), never by the
round. Each character has a **price tier** 1–3, set by hand per class
(`AUTOB_TIERS` in `@jforge/content/autob`) from how well the class does
in 3v3 duels: the strongest (Warrior, Lancer, Rogue, Paladin) cost 3,
the middle (Archer, Phalanx, Geomancer, Healer) 2 and the weakest (Sage,
Warlock, Chronomancer, Mage) 1, so a weak class is a cheap pick rather
than a bad one. Every shop class must be in the table (a test checks);
one missing would take the middle tier, 2. The tier is its price in
gold.
Selling pays back what its copies cost. A unit's **encounter strength**
is its gold cost: price × copies (1★ 1, 2★ 3, 3★ 9); gear adds nothing
to it, since only the house's teams are measured and they wear none.

**Gear** (`gear.ts`). After every round that doesn't end the run, won or
lost, one piece of the world's gear drops into the player's **stash**,
drawn from the run's seed and the round. A unit wears one piece per slot
(`AUTOB_SLOTS`: weapon, off hand, body and one ring, fewer than jrpg's
to keep it simple, so only those kinds drop), only of the categories its class
can use (as in "Gear restrictions" and "Hands"); a weapon replaces its
attack, as anywhere. A Dual Wield unit with a main hand and a free off
hand takes a second one-handed weapon there. Gear adds to the unit's
stats at its star. Putting a piece on returns what the slot held to the
stash, and a two-handed weapon returns the off hand too, as does taking
the main hand off; taking it off, selling the unit or
merging it away (the kept copy keeps its own) returns its gear too. The
house's units wear none.

**Shop and pool** (`shop.ts`). Each round the shop offers 5 units. A
slot draws a tier by the level's odds (`SHOP_ODDS`: level 1–2 all tier
1, level 10 5/30/65%), then a class of that tier weighted by copies left
in the run's **pool** (18 / 15 / 12 copies per class of tier 1 / 2 / 3).
Buying takes a copy out, selling puts its copies back. A tier with none
left gives way to the nearest one, cheaper first. A reroll costs 2. The
**bench** holds 9 units; a full bench still takes a copy that completes
a merge.

**Gold and levels** (`economy.ts`). Every round pays 5, plus 1 interest
per 10 gold held (at most 5), plus a streak bonus of 1 / 2 / 3 for 2–3 /
4 / 5+ wins or losses in a row; a win pays 1 more. Every round gives 2
experience, and 4 more cost 4 gold. Levels run 1–10, with 2, 2, 6, 10,
20, 36, 48, 76, 84 experience to the next. The **level is how many units
may stand on the board**.

**The house's teams** (`opponents.ts`). Rounds come in stages of 5. Each
round is a fight against a team of the house's, after TFT: made of the
same characters the player buys, drawn the same way (`drawFromPool`, by
the house's level's odds) from a **pool of the house's own**, as full as
the player's at the start and drawn anew each round. The house spends a
**budget** of gold that goes up every round (2 + 2.65 per round after the
first). Its **level** grows as the player's would with no experience
bought (2 a round) and is how many units it fields. It draws units while
the budget pays for the one drawn and its level has room, then spends
the rest raising units at random a star, as far as its pool has the
copies. A team's encounter strength, the gold cost of its units, never
exceeds the budget. The draw follows the run's seed and round. Each unit
stands in its own row (or by weapon: ranged behind) in a random free
hex, or the nearest row with room. The planning screen shows the team
where it will stand.

**Lives and the end.** A run starts with 3 lives. A lost round (or a
draw) costs one; losing the last loses the run. Living through round 30
wins it. The score is the rounds lived through. The run is saved in the
browser after every change, with `SAVE_VERSION`. A fight follows from
the run alone, so a reload during one returns to planning and the same
fight.

**The board** (`hex.ts`). After TFT: each side has 4 rows of 7 hexes,
row 0 at the front, and the two sides form one 8×7 arena, the enemy's on
top, odd rows half a hex to the right. Distances are hex steps.

**The fight** (`fight.ts`: a fighter and its numbers in `fighter.ts`,
attacks and damage in `fightWork.ts`, skills in `fightSkills.ts`). Real time in ticks of 0.1 s; melee's game
time 100 is one second. Each tick, timed effects run out, then every
unit acts in order:

- A unit with no enemy in range steps one hex along a shortest free way
  toward a hex from which it reaches one, every 0.5 s. Melee weapons
  reach 1 hex, ranged weapons 4. Speed 0 (an obstacle's) never acts.
- Its **target** is the nearest enemy, a tie drawn from the fight's
  seed; it keeps that target while it is in range, even if another comes
  nearer. In range, it attacks its target every 10 / speed seconds, at least 0.3 s: attack × 50 / (50 +
  defence) × the target's resistance to the weapon's damage type,
  ±10%, at least 1 unless immune.
- **Mana**: +10 per attack, +5 per hit taken. When a unit has the mana
  for its next skill (30 + 5 × the skill's MP cost) and a target for it,
  it casts that instead of attacking, empties its mana and moves on to
  its next skill.
- Skills hit by their area: single; plus and square the target and its
  neighbours; line the target and the hex behind it; row the target's
  row; reach every one of the target's side within the caster's range.
  Enemy skills aim at the target in range; ally skills at the most hurt
  ally; self skills at the caster; "any" skills at an ally when they
  help.
- **Effects that work**: strike (power, armour pierce, finisher), magical
  damage (power, element, drain), heal (by magic or max HP), timed stat
  modifiers, heal / damage over time and shields, summons (the
  Geomancer's boulder) and Shatter. Any other effect makes a skill one
  autob doesn't cast.
- **One skill per class** (`AUTOB_SKILLS` in `@jforge/content/autob`), so
  a unit reads at a glance: Warrior Cleave, Lancer Skewer, Archer Volley,
  Mage Arcane Explosion, Healer Heal, Chronomancer Haste, Warlock Drain, Rogue
  Coup de Grâce, Paladin Aegis, Phalanx Shield Wall, Sage Arcane Wave.
  The **Geomancer** alone has two, a combo: **Raise Boulder** puts a
  boulder on a free hex next to its target, nearest the caster (two at
  most, a third crumbles the oldest), and **Shatter** blows up its oldest
  boulder for magic impact damage to everyone next to it, friend or foe;
  with no boulder it raises one first. A boulder takes up its hex, can
  be attacked and never acts; a side of boulders alone has lost.
- A side with nobody standing loses; both at once, or still fighting
  after 30 s, is a draw.

**Balance.** A simple bot (`bot.ts`: buys copies of what it owns first,
keeps 10 gold for interest, levels when rich, fields its strongest units
by their preferred rows, puts stashed gear on the first fielded unit
with that slot free) lives through about 17 rounds on average and wins
one run in four; a test keeps it past the third stage on average, short of
the end, winning at most a quarter of its runs.

Not yet: traits and synergies, a choice between rewards after
stages, the remaining skill effects.

## Phases

1. **Engine core** (done): types, seeded RNG, stats and modifiers, time and
   gauges, basic attack, KO, victory, defeat, draw. Tests, no new screens.
2. **Grid and skills**: rows and reach, targeting shapes, elements and
   resistances, statuses, skills as data, the 4 types' skills, monsters.
3. **melee screens**: battle screen (playable: you control the party, AI
   the enemies), sandbox, auto-battle, simulation.
4. **char** (done): first a character builder, now a read-only codex of
   `libs/content`.
5. **Skill designer**: dropped with the builder; content is written as
   code.
6. **jrpg** (done): runs on its content and the battle library.
7. **autob** (done): an autobattler on its content's classes.

Done since: gear, levels and growth (jrpg), more classes.

Later: character attributes, multi-cell bosses, editable monster AI,
cloud saves.
