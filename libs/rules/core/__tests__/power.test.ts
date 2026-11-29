import { describe, expect, it } from "vitest";
import type { Creature } from "../format";
import { estimatePower, type PowerTuning } from "../power";

const tuning: PowerTuning = {
  scale: 0.023,
  min: 1,
  defenceK: 50,
  poison: { power: 0.4, ticks: 5 },
  ignite: { power: 0.15, ticks: 5 },
  bleed: { power: 0.15, ticks: 5 },
};

const unit = (scale: number): Creature => ({
  id: "unit",
  name: "Unit",
  stats: {
    maxHp: 100 * scale,
    maxMp: 0,
    attack: 20 * scale,
    magic: 0,
    defence: 0,
    spirit: 0,
    speed: 10,
  },
  weapon: {
    id: "fists",
    name: "Fists",
    columns: 1,
    depth: 1,
    damageType: "blunt",
    kind: "melee",
  },
});

describe("estimatePower", () => {
  it("given a unit with twice the HP and attack of another, when both are estimated, then its estimate is twice as high", () => {
    const weak = unit(4);
    const strong = unit(8);

    const ratio = estimatePower(strong, tuning) / estimatePower(weak, tuning);

    expect(ratio).toBeCloseTo(2, 1);
  });

  it("given a game's tuning with twice the scale, when a unit is estimated, then the estimate is twice as high", () => {
    const def = unit(4);

    const doubled = estimatePower(def, { ...tuning, scale: tuning.scale * 2 });

    expect(doubled).toBeCloseTo(2 * estimatePower(def, tuning), 0);
  });

  it("given a harmless unit, when it is estimated, then it is worth the tuning's least", () => {
    const def = unit(0);

    const power = estimatePower(def, { ...tuning, min: 3 });

    expect(power).toBe(3);
  });
});
