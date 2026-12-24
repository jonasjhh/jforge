import {
  CLOSE_RANKS_SHARE,
  SOUL_LINK_SHARE,
  DEFENCE_STAGGER_MAX,
  FINISH_BELOW,
  PARRY_RIPOSTE,
  SET_SPEARS_HIT,
  SPEAR_WALL_HIT,
  SPEAR_WALL_TAKEN,
  type Skill,
  type StatusDef,
  type StrikeMark,
} from "./format";
import { strengthsOf } from "./strengths";
import type { Library } from "./types";

// Skills in words, and what makes one unusable: for the codex to describe
// skills, and for the content's tests to check them.

/** What a strike leaves, in words. */
const LEFT: Record<StrikeMark, string> = {
  pin: "pins",
  ignite: "sets burning",
  bleed: "bleeds",
  sunder: "sunders defence",
  garrote: "garrotes (bleeds by max HP, silences)",
  chill: "chills",
  disarm: "disarms (bare hands)",
};

const pct = (share: number) => `${Math.round(share * 100)}%`;
const jumpCount = (jumps: number) => (jumps === 1 ? "once" : `${jumps} times`);

/** Whether a skill is a spell, which silence blocks. */
export function isSpell(skill: Skill): boolean {
  return skill.category === "spell";
}

/** One line on what a skill does, from its data: "Fire damage x1.2, plus". */
export function effectSummary(skill: Skill): string {
  return `${effectText(skill)}${skill.ignoreCover ? ", past cover" : ""}${skill.frontRow ? ", enemy front row" : ""}`;
}

function effectText(skill: Skill): string {
  const { effect } = skill;
  const shape = skill.area === "single" ? "" : `, ${skill.area}`;
  switch (effect.type) {
    case "damage":
      return `${effect.flat ? `${effect.power} ${effect.element} damage` : `${effect.element} damage ×${effect.power}`}${effect.split ? ` each, ×${effect.split} shared` : ""}${effect.vsEmpowered ? ` (×${effect.vsEmpowered} if empowered)` : ""}${effect.drain ? `, drains ${pct(effect.drain)}` : ""}${effect.burnMp ? `, burns ${effect.burnMp} MP` : ""}${effect.chill ? ", chills" : ""}${effect.chain ? `, jumps ${jumpCount(effect.jumps ?? 1)} to the weakest neighbour at ${pct(effect.chain)}` : ""}${effect.stagger ? `, staggers ${pct(effect.stagger)}` : ""}${effect.charge ? `, charges: +${pct(effect.charge.bonus)} power and +${effect.charge.cost} MP per charge, up to ${effect.charge.max}` : ""}${effect.unravel ? ` per harmful effect, up to ×${effect.unravel}, ending them` : ""}${effect.edge !== undefined ? `, ×${effect.edge} off the aimed cell` : ""}${shape}`;
    case "strike":
      if (effect.execute) {
        return `executes a foe below ${pct(effect.execute)} HP (not a boss): all its HP, past shields${shape}`;
      }
      return `${effect.advance ? "charging " : ""}${effect.blink ? "blinking " : ""}${effect.thrown ? "thrown " : ""}weapon strike ×${effect.power}${effect.byDefence ? " by defence" : ""}${effect.fullFromMiddle ? ", full from the middle row" : ""}${effect.hits ? `, ${effect.hits} hits` : ""}${effect.push ? (effect.push > 0 ? `, pushes ${effect.push}` : `, pulls ${-effect.push}`) : ""}${effect.leaves ? `, ${LEFT[effect.leaves]}` : ""}${effect.weaken ? `, weakens to ×${effect.weaken}` : ""}${effect.stagger ? `, staggers ${pct(effect.stagger)}` : ""}${effect.staggerPerDefence ? `, staggers ${pct(effect.staggerPerDefence)} per defence (up to ${pct(DEFENCE_STAGGER_MAX)})` : ""}${effect.armourPierce ? `, ignores ${pct(effect.armourPierce)} defence` : ""}${effect.finisher ? `, ×${effect.finisher} below ${pct(effect.finishBelow ?? FINISH_BELOW)} HP` : ""}${effect.mend ? `, heals the most-hurt ally ${pct(effect.mend)} of the damage` : ""}${effect.element ? `, ${effect.element} damage` : ""}${effect.magicShare ? `, ${pct(effect.magicShare)} from magic` : ""}${effect.wounded ? `, up to ×${1 + effect.wounded} on the wounded` : ""}${effect.drain ? `, drains ${pct(effect.drain)}` : ""}${effect.stealMp ? `, steals ${effect.stealMp} MP` : ""}${effect.chain ? `, jumps to the weakest neighbour at ${pct(effect.chain)}` : ""}${effect.bleedOut ? `, bleeds out a garrote at ×${effect.bleedOut}` : ""}${shape}`;
    case "heal":
      return `heals ×${effect.power} ${effect.of === "maxHp" ? "max HP" : "magic"}${shape}`;
    case "modify": {
      const m = effect.modifier;
      return `${m.stat} ${change(m)}${m.less ? `, then −${m.less},` : ""} for ${m.duration}${shape}`;
    }
    case "status":
      return `${statusSummary(effect.status)}${effect.stagger ? `, staggers ${pct(effect.stagger)}` : ""}${effect.hasten ? `, hastens ${pct(effect.hasten)}` : ""}${shape}`;
    case "ground":
      return `sets the ground alight: ${statusSummary(effect.ground)} on whoever stands there${shape}`;
    case "cleanse":
      return `removes harmful statuses and debuffs${shape}`;
    case "teleport":
      return "moves the caster to an empty cell on its side";
    case "gauge":
      return `sets the turn gauge to ${pct(effect.to)}${shape}`;
    case "summon": {
      const many =
        effect.limit && effect.limit > 1 ? `, up to ${effect.limit}` : "";
      return `summons a ${effect.creature.name}${many}${effect.anySide ? ", either side" : ""}${effect.total ? `, ${effect.total} creatures in all` : ""}${effect.taunts ? ", taunts" : ""}${effect.attackPerMagic ? `, attack = magic ×${effect.attackPerMagic}` : ""}${effect.magicPerMagic ? `, magic = magic ×${effect.magicPerMagic}` : ""}`;
    }
    case "shatter":
      return `shatters a boulder: ${effect.element} damage ×${effect.power} around it`;
    case "reinforce":
      return `worn armour's defence ×${effect.factor} (at least +${effect.least}) for ${effect.duration}${shape}`;
    case "prolong":
      return `makes helpful effects on an ally, or harmful ones on an enemy, last ${pct(effect.share)} longer${shape}`;
    case "heave":
      return `heaves back ${effect.rows} row${effect.rows === 1 ? "" : "s"}${shape}`;
    case "revive":
      return `revives with ×${effect.power} ${effect.of === "maxHp" ? "max HP" : "magic HP"}${shape}`;
    case "rescue":
      return "pulls an ally back, the caster takes its place";
    case "sacrifice": {
      const m = effect.modifier;
      return `gives up a summon: heals by its HP, ${m.stat} ${change(m)} for ${m.duration}`;
    }
    case "rewind":
      return `gives back the HP lost since its last turn${shape}`;
    case "restoreMp":
      return `restores ${effect.amount} MP${shape}`;
    case "shapeshift": {
      const f = effect.form;
      return `becomes a ${f.name} until used again: ${f.weapon.name}, max HP ×${f.maxHp}, attack ×${f.attack}, defence ×${f.defence}, no other skills`;
    }
  }
}

function change(m: { op: "add" | "mul"; value: number }): string {
  return m.op === "mul" ? `×${m.value}` : signed(m.value);
}

/** What a status does, with its own strengths. */
function statusSummary(st: StatusDef): string {
  const s = strengthsOf(st);
  const lasts = `for ${st.interval}`;
  switch (st.effect) {
    case "damage":
      return `${st.damageType ?? ""} damage ×${st.power} ${st.stat} over ${st.ticks} ticks`;
    case "heal":
      return `heals ×${st.power} ${st.stat} over ${st.ticks} ticks`;
    case "bomb":
      return `bomb: ${st.damageType} damage ×${st.power} ${st.stat} after ${st.interval}`;
    case "shield":
      return `shield of ×${st.power} ${st.stat} ${lasts}`;
    case "manaShield":
      return `mana shield: damage drains MP instead of HP ${lasts}`;
    case "stealth":
      return `stealth ${lasts}: ambush ×${s.ambush}`;
    case "smoke":
      return `hides an ally: can't be singled out ${lasts}`;
    case "lifeline":
      return `can't be knocked out ${lasts}`;
    case "taunt":
      return `taunts ${lasts}`;
    case "intercept":
      return `intercepts ${lasts}`;
    case "trueFlight":
      return `ranged weapon hits ignore cover and deal ×${s.shots} ${lasts}`;
    case "arcaneEdge":
      return `weapon hits deal arcane damage besides, ${st.stat} ×${st.power}, ${lasts}`;
    case "coat":
      return `coats the blade: weapon hits poison ${lasts}`;
    case "bless":
      return `${s.dealt === 1 ? "wards:" : `blesses: deals ×${s.dealt},`} takes ×${s.taken}${s.speed !== undefined && s.speed !== 1 ? `, speed ×${s.speed}` : ""} ${lasts}`;
    case "stoneSkin":
      return `stone skin: defence ×${s.defence}, unpushable ${lasts}`;
    case "expose":
      return `exposes: takes ×${s.taken} ${lasts}`;
    case "weaken":
      return `weakens: deals ×${s.dealt} ${lasts}`;
    case "silence":
      return `silences ${lasts}`;
    case "petrify":
      return `petrifies ${lasts}: can't act, takes ×${s.taken}`;
    case "flameShield":
      return `${s.defence !== 1 ? `defence ×${s.defence}, ` : ""}melee attackers take ${st.damageType ?? "fire"} damage ×${st.power} ${st.stat} ${lasts}`;
    case "frostArmour":
      return `frost armour: shield of ×${st.power} ${st.stat}, defence ×${s.defence}, chills melee attackers ${lasts}`;
    case "spearWall":
      return `spear wall: the front row facing it deals ×${SPEAR_WALL_TAKEN} in melee to its row, and foes moving in take a ×${SPEAR_WALL_HIT} hit ${lasts}`;
    case "soulLink":
      return `links: the caster takes ${pct(SOUL_LINK_SHARE)} of its damage instead ${lasts}`;
    case "closeRanks":
      return `closes ranks: takes ${pct(CLOSE_RANKS_SHARE)} of each melee hit on allies next to it ${lasts}`;
    case "rally":
      return `rallies: healing received ×${s.healed} ${lasts}`;
    case "setSpears":
      return `sets spears: foes hitting its row in melee take a ×${SET_SPEARS_HIT} thrust back ${lasts}`;
    case "parry":
      return `parries the next melee hit and ripostes ×${PARRY_RIPOSTE} ${lasts}`;
    case "mirrorImage":
      return `an illusion takes the next single-target hit ${lasts}`;
    case "disarm":
      return `disarms: fights with bare hands ${lasts}`;
  }
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

/**
 * What stops a skill from being usable, in words; empty when it is fine.
 * With the library, what a summon puts in is checked too.
 */
export function skillProblems(skill: Skill, library?: Library): string[] {
  const problems: string[] = [];
  if (skill.name.trim() === "") problems.push("Give the skill a name.");
  if (skill.mpCost < 0) problems.push("MP cost can't be negative.");
  if ((skill.hpCost ?? 0) < 0) problems.push("HP cost can't be negative.");
  const { effect } = skill;
  if ("power" in effect && effect.power <= 0) {
    problems.push("Power must be above 0.");
  }
  if (
    effect.type === "strike" &&
    skill.target !== (skill.area === "wave" ? "self" : "enemy")
  ) {
    problems.push(
      skill.area === "wave"
        ? "A wave starts from its caster: target self."
        : "A weapon strike must target an enemy.",
    );
  }
  if (
    effect.type === "strike" &&
    (effect.blink || effect.chain) &&
    skill.area !== "single"
  ) {
    problems.push("A blink or a jump needs a single target.");
  }
  if (effect.type === "damage" && effect.chain && skill.area !== "single") {
    problems.push("A jump needs a single target.");
  }
  if (skill.frontRow && skill.target !== "enemy") {
    problems.push("A front-row skill targets an enemy.");
  }
  if (effect.type === "strike" && effect.blink && effect.advance) {
    problems.push("A strike can blink or charge, not both.");
  }
  if (
    effect.type === "strike" &&
    effect.thrown &&
    (effect.blink || effect.advance)
  ) {
    problems.push("A thrown strike can't blink or charge.");
  }
  if (
    effect.type === "strike" &&
    effect.execute !== undefined &&
    (skill.area !== "single" || effect.execute <= 0 || effect.execute >= 1)
  ) {
    problems.push(
      "An execution needs a single target and a share of HP between 0 and 1.",
    );
  }
  if (
    (effect.type === "modify" || effect.type === "sacrifice") &&
    effect.modifier.duration <= 0
  ) {
    problems.push("A buff or debuff needs a duration.");
  }
  if (effect.type === "status") {
    if (effect.status.name.trim() === "") problems.push("Name the status.");
    if (effect.status.interval <= 0 || effect.status.ticks < 1) {
      problems.push("A status needs a duration.");
    }
  }
  if (effect.type === "ground") {
    if (effect.ground.name.trim() === "") problems.push("Name the ground.");
    if (effect.ground.interval <= 0 || effect.ground.ticks < 1) {
      problems.push("A ground needs a duration.");
    }
    if (effect.ground.effect !== "damage") {
      problems.push("A ground only deals damage for now.");
    }
    if (skill.area !== "row") problems.push("A ground covers a row.");
  }
  if (effect.type === "gauge" && (effect.to <= 0 || effect.to > 1)) {
    problems.push("The gauge must be set above 0 and at most full.");
  }
  if (
    effect.type === "reinforce" &&
    (effect.factor <= 1 || effect.duration <= 0)
  ) {
    problems.push("Reinforcing needs a factor above 1 and a duration.");
  }
  if (effect.type === "prolong" && effect.share <= 0) {
    problems.push("Prolong by more than nothing.");
  }
  if (effect.type === "heave" && effect.rows < 1) {
    problems.push("Heave at least one row.");
  }
  if (effect.type === "shapeshift" && skill.target !== "self") {
    problems.push("A shapeshift targets its caster.");
  }
  if (effect.type === "restoreMp" && effect.amount <= 0) {
    problems.push("Restore at least 1 MP.");
  }
  if (effect.type === "summon") {
    const type = library?.archetypes.find(
      (a) => a.id === effect.source?.archetypeId,
    );
    if (!effect.source) problems.push("Pick a summon for it to put in.");
    else if (library && !type) problems.push("The summon it puts in is gone.");
    else if (type && type.kind !== "summon") {
      problems.push(`${type.name} is not a summon.`);
    }
  }
  return problems;
}
