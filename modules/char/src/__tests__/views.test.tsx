// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { catalogue } from "@jforge/content/catalogue";
import { TWO_HANDED, characterStats } from "@jforge/rules/core";
import { ArchetypeView } from "../ArchetypeView";
import { CharacterView } from "../CharacterView";
import { GearView } from "../GearView";
import { PathsView } from "../PathsView";
import { SkillView } from "../SkillView";
import { statScale } from "../scale";

afterEach(cleanup);

const library = catalogue();
const scale = statScale(library);

describe("CharacterView", () => {
  it("given a character in gear, when it shows, then its stats with gear show beside its base", () => {
    const character = library.characters.find((c) => c.gear.weapon)!;
    const stats = characterStats(library, character)!;

    render(
      <CharacterView
        character={character}
        library={library}
        scale={scale}
        onOpenArchetype={vi.fn()}
        onOpenGear={vi.fn()}
      />,
    );

    const attack = within(
      screen.getByRole("table", { name: "Stats" }),
    ).getByRole("row", { name: /Attack/ });
    expect(attack.textContent).toContain(String(stats.base.attack));
    expect(attack.textContent).toContain(String(stats.total.attack));
  });

  it("given a character whose archetype is gone, when it shows, then it says so", () => {
    const orphan = { ...library.characters[0]!, archetypeId: "nobody" };

    render(
      <CharacterView
        character={orphan}
        library={library}
        scale={scale}
        onOpenArchetype={vi.fn()}
        onOpenGear={vi.fn()}
      />,
    );

    expect(screen.getByText(/is gone/)).toBeTruthy();
  });
});

describe("SkillView", () => {
  it.each([
    ["fireball", "spell"],
    ["cleave", "skill"],
  ])("given %s, when it shows, then it is named a %s", (id, category) => {
    const skill = library.skills.find((s) => s.id === id)!;

    render(
      <SkillView skill={skill} library={library} onOpenArchetype={vi.fn()} />,
    );

    expect(screen.getByText(category, { exact: true })).toBeTruthy();
  });

  it("given a skill a class has, when its holder is pressed, then that class is opened", () => {
    const holder = library.archetypes.find((a) => a.skills.length > 0)!;
    const skill = library.skills.find((s) => s.id === holder.skills[0])!;
    const onOpenArchetype = vi.fn();
    render(
      <SkillView
        skill={skill}
        library={library}
        onOpenArchetype={onOpenArchetype}
      />,
    );

    const known = screen.getByRole("list", { name: "Known by" });
    fireEvent.click(within(known).getAllByRole("button")[0]!);

    expect(onOpenArchetype).toHaveBeenCalledOnce();
    expect(
      library.archetypes
        .filter((a) => a.skills.includes(skill.id))
        .map((a) => a.id),
    ).toContain(onOpenArchetype.mock.calls[0]![0].id);
  });
});

describe("GearView", () => {
  it("given a sword, when it shows, then its bonuses and the classes that can use it show", () => {
    const sword = library.gear.find((g) => g.weapon)!;

    render(
      <GearView
        gear={sword}
        library={library}
        onOpenArchetype={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );

    expect(screen.getByText("Gives:")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Usable by" })).toBeTruthy();
  });

  it("given a shield, when it shows, then its block is among what it gives", () => {
    const shield = library.gear.find((g) => g.block)!;

    render(
      <GearView
        gear={shield}
        library={library}
        onOpenArchetype={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );

    const bonuses = screen.getByRole("list", { name: "Bonuses" });
    expect(bonuses.textContent).toMatch(/block/i);
  });

  it("given a two-handed weapon, when it shows, then it is badged two-handed", () => {
    const twoHanded = library.gear.find(
      (g) => g.category && TWO_HANDED.includes(g.category),
    )!;

    render(
      <GearView
        gear={twoHanded}
        library={library}
        onOpenArchetype={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );

    expect(screen.getByText("two-handed")).toBeTruthy();
  });

  it("given gear a character wears, when its wearer is pressed, then that character is opened", () => {
    const wearer = library.characters.find((c) => c.gear.weapon)!;
    const gear = library.gear.find((g) => g.id === wearer.gear.weapon)!;
    const onOpenCharacter = vi.fn();
    render(
      <GearView
        gear={gear}
        library={library}
        onOpenArchetype={vi.fn()}
        onOpenCharacter={onOpenCharacter}
      />,
    );

    fireEvent.click(
      within(screen.getByRole("group", { name: "Worn by" })).getByRole(
        "button",
        { name: new RegExp(wearer.name) },
      ),
    );

    expect(onOpenCharacter).toHaveBeenCalledWith(wearer);
  });
});

describe("PathsView", () => {
  it("given the class paths, when a class in the table is pressed, then that class is opened", () => {
    const onOpenClass = vi.fn();
    render(<PathsView library={library} onOpenClass={onOpenClass} />);

    fireEvent.click(
      within(screen.getByRole("table", { name: "Class paths" })).getByRole(
        "button",
        { name: /^Warrior/ },
      ),
    );

    expect(onOpenClass).toHaveBeenCalledWith("class-warrior");
  });

  it("given a class on no path, when it is pressed, then that class is opened", () => {
    const onOpenClass = vi.fn();
    const lonely = {
      ...library.archetypes.find((a) => a.id === "class-warrior")!,
      id: "class-lonely",
      name: "Lonely",
      comesFrom: undefined,
    };
    render(
      <PathsView
        library={{ ...library, archetypes: [...library.archetypes, lonely] }}
        onOpenClass={onOpenClass}
      />,
    );

    fireEvent.click(
      within(screen.getByRole("region", { name: "Not on a path" })).getByRole(
        "button",
        { name: /^Lonely/ },
      ),
    );

    expect(onOpenClass).toHaveBeenCalledWith("class-lonely");
  });
});

describe("ArchetypeView", () => {
  it("given the Viper, when it shows, then it says it is immune to poison", () => {
    const viper = library.archetypes.find((a) => a.id === "enemy-viper")!;

    render(
      <ArchetypeView
        archetype={viper}
        library={library}
        scale={scale}
        onOpenSkill={vi.fn()}
        onOpenClass={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );

    expect(screen.getByText(/immune to poison/)).toBeTruthy();
  });

  it("given the Wolf, when it shows, then it names no resistances of its own", () => {
    const wolf = library.archetypes.find((a) => a.id === "enemy-wolf")!;

    render(
      <ArchetypeView
        archetype={wolf}
        library={library}
        scale={scale}
        onOpenSkill={vi.fn()}
        onOpenClass={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );

    expect(screen.queryByText(/immune to|takes \d/)).toBeNull();
  });
});

describe("summons", () => {
  const imp = library.archetypes.find(
    (a) => a.kind === "summon" && a.name === "Imp",
  )!;
  const summonImp = library.skills.find(
    (s) =>
      s.effect.type === "summon" && s.effect.source?.archetypeId === imp.id,
  )!;

  it("given the Imp summon, when it shows, then it is a summon and the skill that puts it in can be opened", () => {
    const onOpenSkill = vi.fn();

    render(
      <ArchetypeView
        archetype={imp}
        library={library}
        scale={scale}
        onOpenSkill={onOpenSkill}
        onOpenClass={vi.fn()}
        onOpenCharacter={vi.fn()}
      />,
    );
    fireEvent.click(
      within(screen.getByRole("list", { name: "Summoned by" })).getByRole(
        "button",
        { name: `Open ${summonImp.name}` },
      ),
    );

    expect(
      within(screen.getByRole("list", { name: "About" })).getByText("Summon"),
    ).toBeTruthy();
    expect(onOpenSkill).toHaveBeenCalledWith(summonImp.id);
  });

  it("given a skill that summons, when what it puts in is pressed, then that summon is opened", () => {
    const onOpenArchetype = vi.fn();
    render(
      <SkillView
        skill={summonImp}
        library={library}
        onOpenArchetype={onOpenArchetype}
      />,
    );

    fireEvent.click(
      within(screen.getByRole("list", { name: "Puts in" })).getByRole(
        "button",
        { name: `Open ${imp.name}` },
      ),
    );

    expect(onOpenArchetype).toHaveBeenCalledWith(imp);
  });
});
