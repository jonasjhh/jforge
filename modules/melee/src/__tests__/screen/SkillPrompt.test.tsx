// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createBattle, type Skill, type Unit } from "@jforge/battle";
import { SkillPrompt } from "@jforge/battle/screen/SkillPrompt.tsx";
import { def, place } from "../../../shared/__tests__/helpers";

afterEach(cleanup);

const fireball: Skill = {
  id: "fireball",
  name: "Fireball",
  category: "spell",
  description: "",
  mpCost: 6,
  target: "any",
  area: "plus",
  effect: { type: "damage", kind: "magical", element: "fire", power: 1 },
};
const AIM = { side: "enemy", col: 1, row: 1 } as const;

/** A hero on the player side and a foe on the enemy side. */
function units(): { hero: Unit; foe: Unit } {
  const [hero, foe] = createBattle(
    {
      placements: [
        place(def("hero"), "player", 0),
        place(def("foe"), "enemy", 0),
      ],
    },
    1,
  ).units;
  return { hero: hero!, foe: foe! };
}

const prompt = (skill: Skill, aim: typeof AIM | null, victims: Unit[]) =>
  render(
    <SkillPrompt
      skill={skill}
      aim={aim}
      victims={victims}
      casterSide="player"
    />,
  ).container.textContent;

describe("SkillPrompt", () => {
  it("given a single-target skill, when it is chosen, then it says whom to tap", () => {
    const strike: Skill = { ...fireball, target: "enemy", area: "single" };

    const text = prompt(strike, null, []);

    expect(text).toBe("Fireball — tap a highlighted enemy.");
  });

  it("given an area skill with a cast time and no aim yet, when it is chosen, then it says how to aim and that it lands later", () => {
    const meteor: Skill = { ...fireball, castTime: 100 };

    const text = prompt(meteor, null, []);

    expect(text).toContain("Fireball — tap any cell to aim.");
    expect(text).toContain("It lands after a delay");
  });

  it("given an aimed area skill on a foe, when it shows, then it counts the foe and asks to tap again", () => {
    const { foe } = units();

    const text = prompt(fireball, AIM, [foe]);

    expect(text).toBe("Fireball hits 1 enemy. Tap again to cast.");
  });

  it("given an aimed area skill on a foe and an ally, when it shows, then it warns of the ally", () => {
    const { hero, foe } = units();

    const text = prompt(fireball, AIM, [foe, hero]);

    expect(text).toBe("Fireball hits 1 enemy and hero! Tap again to cast.");
  });

  it("given an aimed area skill on nobody, when it shows, then it says it would hit nothing", () => {
    const text = prompt(fireball, AIM, []);

    expect(text).toBe("Fireball would hit nothing. Tap again to cast.");
  });
});
