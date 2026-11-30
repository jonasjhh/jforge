import {
  GEAR_CATEGORY_NAMES,
  PASSIVE_NAMES,
  archetypeSkills,
  effectSummary,
  type Archetype,
  type Character,
  type Library,
  type Resistances,
  type Stats,
} from "@jforge/rules/core";
import { ClassPaths } from "./ClassPaths";
import { Hero } from "./Hero";
import { Links } from "./Links";
import { KINDS, ROW_NAMES } from "./labels";
import { skillCost } from "./skillCost";
import { StatsTable } from "./StatsTable";
import { UnitIcon } from "./UnitIcon";
import { WeaponLine } from "./WeaponLine";

/** Its own resistances in words: "immune to poison", "takes 2× fire". */
function resistances(of: Resistances | undefined): string[] {
  return Object.entries(of ?? {}).map(([type, taken]) =>
    taken === 0 ? `immune to ${type}` : `takes ${taken}× ${type}`,
  );
}

interface ArchetypeViewProps {
  archetype: Archetype;
  library: Library;
  /** Each stat's full bar. */
  scale: Stats;
  onOpenSkill: (id: string) => void;
  onOpenClass: (id: string) => void;
  onOpenCharacter: (character: Character) => void;
}

/**
 * A class, enemy type or summon: its stats, weapon, traits, skills, and
 * its paths (a class) or what summons it (a summon).
 */
export function ArchetypeView({
  archetype,
  library,
  scale,
  onOpenSkill,
  onOpenClass,
  onOpenCharacter,
}: ArchetypeViewProps) {
  const isClass = archetype.kind === "class";
  const isSummon = archetype.kind === "summon";
  const summonedBy = library.skills.filter(
    (s) =>
      s.effect.type === "summon" &&
      s.effect.source?.archetypeId === archetype.id,
  );
  const characters = library.characters.filter(
    (c) => c.archetypeId === archetype.id,
  );
  const uses = archetype.proficiencies?.map((p) => GEAR_CATEGORY_NAMES[p]);
  return (
    <>
      <Hero
        name={archetype.name}
        icon={<UnitIcon archetype={archetype} />}
        foe={archetype.kind === "enemy"}
        badges={[
          KINDS[archetype.kind].label,
          `${ROW_NAMES[archetype.preferredRow] ?? "Front"} row`,
          archetype.obstacle ? "obstacle: never acts" : "",
          ...archetype.traits,
          ...resistances(archetype.resistances),
        ]}
      />
      <StatsTable stats={archetype.baseStats} scale={scale} />
      <div className="facts">
        <WeaponLine weapon={archetype.weapon} />
        {isClass && (
          <p className="fact">
            <span className="fact-label">Uses</span>{" "}
            {uses === undefined
              ? "any gear"
              : uses.length === 0
                ? "only gear anyone can use"
                : uses.join(", ")}
          </p>
        )}
        {archetype.passives && archetype.passives.length > 0 && (
          <p className="fact">
            <span className="fact-label">Passives</span>{" "}
            {archetype.passives.map((p) => PASSIVE_NAMES[p]).join(", ")}
          </p>
        )}
      </div>
      <fieldset className="group">
        <legend>Skills</legend>
        <Links
          label="Skills"
          items={archetypeSkills(library, archetype)}
          none="No skills yet."
          note={effectSummary}
          aside={skillCost}
          onOpen={(s) => onOpenSkill(s.id)}
        />
      </fieldset>
      {isClass && (
        <ClassPaths
          archetype={archetype}
          library={library}
          onOpen={onOpenClass}
        />
      )}
      {isSummon ? (
        <fieldset className="group">
          <legend>Summoned by</legend>
          <Links
            label="Summoned by"
            items={summonedBy}
            none="No skill here."
            note={effectSummary}
            aside={skillCost}
            onOpen={(s) => onOpenSkill(s.id)}
          />
        </fieldset>
      ) : (
        <fieldset className="group">
          <legend>Characters</legend>
          <Links
            label="Characters"
            items={characters}
            none="None."
            icon={() => <UnitIcon archetype={archetype} />}
            onOpen={onOpenCharacter}
          />
        </fieldset>
      )}
    </>
  );
}
