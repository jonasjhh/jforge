// The starter designs: the weapons, the skills, the twelve classes as
// creatures and their summons. melee.ts makes classes, gear and heroes of
// them for the catalogue; world.ts arms the world's enemies with them.
// Each game takes its own versions from the catalogue.
// One file per class, holding its skills, the class as a creature and
// what it summons; weapons.ts holds every weapon.

import { cleave, rend, warCry, mightySwing, execute, warrior } from "./warrior";
import {
  armourPierce,
  staggeringThrust,
  weakeningStrike,
  skewer,
  hook,
  charge,
  lancer,
} from "./lancer";
import {
  volley,
  pinningShot,
  quickShot,
  fireArrow,
  aimedShot,
  archer,
} from "./archer";
import {
  arcaneBlast,
  manaShield,
  evocation,
  arcaneExplosion,
  manaTap,
  mage,
} from "./mage";
import { fireball, lightningBolt, frostLance } from "./elements";
import { heal, revive, regen, smite, cure, healer } from "./healer";
import {
  haste,
  slow,
  quicken,
  timeBomb,
  rewind,
  chronomancer,
} from "./chronomancer";
import {
  drain,
  curse,
  sacrifice,
  bloodBolt,
  firebolt,
  summonImp,
  warlock,
} from "./warlock";
import {
  vanish,
  poisonBlade,
  smokeBomb,
  coupDeGrace,
  shadowstep,
  rogue,
} from "./rogue";
import {
  blessing,
  judgment,
  consecrate,
  aegis,
  lastRites,
  paladin,
} from "./paladin";
import {
  raiseBoulder,
  shatter,
  stoneSkin,
  petrifySkill,
  upheaval,
  meteor,
  geomancer,
} from "./geomancer";
import {
  shieldWall,
  intercept,
  shieldBash,
  setSpears,
  pushOfPike,
  rescue,
  phalanx,
} from "./phalanx";
import { expose, silence, manaBurn, rebuke, arcaneWave, sage } from "./sage";

export * from "./weapons";
export * from "./warrior";
export * from "./lancer";
export * from "./archer";
export * from "./mage";
export * from "./elements";
export * from "./healer";
export * from "./chronomancer";
export * from "./warlock";
export * from "./rogue";
export * from "./paladin";
export * from "./geomancer";
export * from "./phalanx";
export * from "./sage";

export const skills = [
  heal,
  revive,
  fireball,
  meteor,
  regen,
  cure,
  cleave,
  rend,
  warCry,
  mightySwing,
  execute,
  aimedShot,
  volley,
  pinningShot,
  quickShot,
  fireArrow,
  arcaneBlast,
  manaShield,
  evocation,
  arcaneExplosion,
  manaTap,
  lightningBolt,
  frostLance,
  armourPierce,
  staggeringThrust,
  weakeningStrike,
  skewer,
  hook,
  haste,
  slow,
  quicken,
  timeBomb,
  rewind,
  drain,
  bloodBolt,
  firebolt,
  summonImp,
  curse,
  consecrate,
  judgment,
  blessing,
  sacrifice,
  vanish,
  shadowstep,
  poisonBlade,
  smokeBomb,
  coupDeGrace,
  aegis,
  lastRites,
  raiseBoulder,
  shatter,
  upheaval,
  stoneSkin,
  petrifySkill,
  shieldWall,
  intercept,
  shieldBash,
  setSpears,
  pushOfPike,
  charge,
  rescue,
  expose,
  silence,
  manaBurn,
  rebuke,
  arcaneWave,
  smite,
];

export const playerTypes = [
  warrior,
  lancer,
  archer,
  mage,
  healer,
  chronomancer,
  warlock,
  rogue,
  paladin,
  geomancer,
  phalanx,
  sage,
];
