import {
  blockText,
  bonusText,
  GEAR_CATEGORY_NAMES,
  TWO_HANDED,
  canUse,
  type Archetype,
  type Character,
  type Gear,
  type Library,
} from "@jforge/rules/core";
import { Hero } from "./Hero";
import { Links } from "./Links";
import { UnitIcon } from "./UnitIcon";
import { WeaponLine } from "./WeaponLine";

interface GearViewProps {
  gear: Gear;
  library: Library;
  onOpenArchetype: (archetype: Archetype) => void;
  onOpenCharacter: (character: Character) => void;
}

/** A piece of gear: its slot, bonuses, and who can and does wear it. */
export function GearView({
  gear,
  library,
  onOpenArchetype,
  onOpenCharacter,
}: GearViewProps) {
  const users = library.archetypes.filter(
    (a) => a.kind === "class" && canUse(a, gear),
  );
  const wearers = library.characters.filter((c) =>
    Object.values(c.gear).includes(gear.id),
  );
  const archetypeOf = (c: Character) =>
    library.archetypes.find((a) => a.id === c.archetypeId);
  return (
    <>
      <Hero
        name={gear.name}
        badges={[
          gear.slot === "offHand" ? "off hand" : gear.slot,
          gear.category ? GEAR_CATEGORY_NAMES[gear.category] : "",
          gear.category && TWO_HANDED.includes(gear.category)
            ? "two-handed"
            : "",
        ]}
      />
      <div className="callout">
        <span className="fact-label">Gives:</span>{" "}
        {gear.bonuses.length > 0 || gear.block ? (
          <ul className="bonuses" aria-label="Bonuses">
            {gear.block ? (
              <li className="bonus good">{blockText(gear.block)}</li>
            ) : null}
            {gear.bonuses.map((b) => (
              <li
                key={`${b.stat}-${b.op}`}
                className={`bonus ${b.value < 0 || (b.op === "mul" && b.value < 1) ? "bad" : "good"}`}
              >
                {bonusText(b)}
              </li>
            ))}
          </ul>
        ) : (
          "nothing"
        )}
      </div>
      {gear.weapon && (
        <div className="facts">
          <WeaponLine weapon={gear.weapon} />
        </div>
      )}
      <fieldset className="group">
        <legend>Usable by</legend>
        <Links
          label="Usable by"
          items={users}
          none="No class here."
          icon={(a) => <UnitIcon archetype={a} />}
          onOpen={onOpenArchetype}
        />
      </fieldset>
      <fieldset className="group">
        <legend>Worn by</legend>
        <Links
          label="Worn by"
          items={wearers}
          none="No one here."
          icon={(c) => {
            const a = archetypeOf(c);
            return a ? <UnitIcon archetype={a} /> : null;
          }}
          onOpen={onOpenCharacter}
        />
      </fieldset>
    </>
  );
}
