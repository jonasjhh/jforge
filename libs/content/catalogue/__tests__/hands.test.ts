import { describe, expect, it } from "vitest";
import {
  ONE_HANDED_POWER,
  OFF_HAND_POWER,
  archetypeOf,
  characterHands,
  fitsSlot,
  handsFor,
  wornGear,
  type Character,
  type Gear,
} from "@jforge/rules/core";
import { catalogue } from "..";

const library = catalogue();
const gear = (id: string): Gear => library.gear.find((g) => g.id === id)!;
const type = (id: string) => library.archetypes.find((a) => a.id === id)!;
const wearing = (archetypeId: string, worn: Character["gear"]): Character => ({
  id: "test",
  name: "Test",
  archetypeId,
  gear: worn,
});

const sword = "weapon-blade";
const dagger = "weapon-dagger";
const claymore = "weapon-greatsword";
const spear = "weapon-spear";
const kite = "offhand-kite";

describe("handsFor", () => {
  it("given a Warrior and a claymore, when its hands are counted, then it takes two", () => {
    const hands = handsFor(type("class-warrior"), gear(claymore));

    expect(hands).toBe(2);
  });

  it("given a Strong Phalanx and a spear, when its hands are counted, then it takes one", () => {
    const hands = handsFor(type("class-phalanx"), gear(spear));

    expect(hands).toBe(1);
  });
});

describe("fitsSlot", () => {
  it("given a Dual Wield Rogue and a dagger, when it is tried in the off hand, then it fits", () => {
    const fits = fitsSlot(type("class-rogue"), gear(dagger), "offHand");

    expect(fits).toBe(true);
  });

  it("given a Paladin without Dual Wield and a sword, when it is tried in the off hand, then it does not fit", () => {
    const fits = fitsSlot(type("class-paladin"), gear(sword), "offHand");

    expect(fits).toBe(false);
  });
});

describe("wornGear", () => {
  it("given a Paladin with a shield and no main hand, when its worn gear is listed, then the shield counts for nothing", () => {
    const paladin = wearing("class-paladin", { offHand: kite });

    const worn = wornGear(library, paladin);

    expect(worn.offHand).toBeUndefined();
  });

  it("given a Warrior with a claymore and a shield, when its worn gear is listed, then the two-hander leaves no hand for the shield", () => {
    const warrior = wearing("class-warrior", {
      weapon: claymore,
      offHand: kite,
    });

    const worn = wornGear(library, warrior);

    expect(worn).toEqual({ weapon: gear(claymore) });
  });
});

describe("characterHands", () => {
  it("given a Paladin with a sword and a kite shield, when its hands are compiled, then the sword hits at one-handed power and the shield blocks", () => {
    const paladin = wearing("class-paladin", { weapon: sword, offHand: kite });

    const hands = characterHands(library, type("class-paladin"), paladin);

    expect(hands.weapon.power).toBe(ONE_HANDED_POWER);
    expect(hands.block).toBe(gear(kite).block);
    expect(hands.offHand).toBeUndefined();
  });

  it("given a Rogue with two daggers, when its hands are compiled, then the off hand hits at off-hand power", () => {
    const rogue = wearing("class-rogue", { weapon: dagger, offHand: dagger });

    const hands = characterHands(library, type("class-rogue"), rogue);

    expect(hands.offHand?.power).toBe(OFF_HAND_POWER);
  });

  it("given a Warrior with a claymore, when its hands are compiled, then it hits at full power", () => {
    const warrior = wearing("class-warrior", { weapon: claymore });

    const hands = characterHands(library, type("class-warrior"), warrior);

    expect(hands.weapon.power ?? 1).toBe(1);
  });

  it("given a Rogue with nothing in its hands, when its hands are compiled, then its own weapon hits at full power", () => {
    const rogue = wearing("class-rogue", {});

    const hands = characterHands(library, type("class-rogue"), rogue);

    expect(hands.weapon).toBe(archetypeOf(library, rogue)!.weapon);
  });
});

describe("the Monk's fists", () => {
  it("given a Monk holding no weapon, when its hands are found, then both fists hit and together count as one weapon", () => {
    const monk = type("class-monk");

    const hands = characterHands(library, monk, wearing("class-monk", {}));

    expect(hands.weapon.name).toBe("Fists");
    expect(hands.offHand?.name).toBe("Fists");
    expect(hands.weapon.power! + hands.offHand!.power!).toBeCloseTo(1);
  });
});
