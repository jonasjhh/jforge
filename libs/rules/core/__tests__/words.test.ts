import { describe, expect, it } from "vitest";
import { bonusText, gearBonuses } from "../words";
import type { Gear } from "../types";

const gear = (bonuses: Gear["bonuses"]): Gear => ({
  id: "g",
  name: "G",
  slot: "weapon",
  bonuses,
});

describe("bonusText", () => {
  it("given an added bonus, when worded, then it reads with a plus", () => {
    const text = bonusText({ stat: "attack", op: "add", value: 3 });

    expect(text).toBe("Attack +3");
  });

  it("given a lowered stat, when worded, then it reads with its minus", () => {
    const text = bonusText({ stat: "speed", op: "add", value: -1 });

    expect(text).toBe("Speed -1");
  });

  it("given a multiplied stat, when worded, then it reads with a times sign", () => {
    const text = bonusText({ stat: "maxHp", op: "mul", value: 1.1 });

    expect(text).toBe("HP ×1.1");
  });
});

describe("gearBonuses", () => {
  it("given gear with two bonuses, when worded, then they read in one line", () => {
    const text = gearBonuses(
      gear([
        { stat: "attack", op: "add", value: 3 },
        { stat: "defence", op: "add", value: 1 },
      ]),
    );

    expect(text).toBe("Attack +3, Defence +1");
  });

  it("given a shield that blocks and adds defence, when worded, then its block comes first, as a percentage", () => {
    const shield: Gear = {
      ...gear([{ stat: "defence", op: "add", value: 2 }]),
      slot: "offHand",
      block: 0.5,
    };

    const text = gearBonuses(shield);

    expect(text).toBe("Block 50%, Defence +2");
  });

  it("given gear with no bonuses, when worded, then it gives nothing", () => {
    const text = gearBonuses(gear([]));

    expect(text).toBe("nothing");
  });
});
