import {
  archetypeOf,
  characterStats,
  characterWeapon,
  equippedGear,
  type Archetype,
  type Character,
  type Library,
  type Stats,
} from "@jforge/rules/core";
import { gearBonuses } from "./bonuses";
import { Hero } from "./Hero";
import { Links } from "./Links";
import { KINDS } from "./labels";
import { StatsTable } from "./StatsTable";
import { UnitIcon } from "./UnitIcon";
import { WeaponLine } from "./WeaponLine";

interface CharacterViewProps {
  character: Character;
  library: Library;
  /** Each stat's full bar. */
  scale: Stats;
  onOpenArchetype: (archetype: Archetype) => void;
  onOpenGear: (id: string) => void;
}

/** A character: its archetype, its gear and the stats they give it. */
export function CharacterView({
  character,
  library,
  scale,
  onOpenArchetype,
  onOpenGear,
}: CharacterViewProps) {
  const archetype = archetypeOf(library, character);
  const stats = characterStats(library, character);
  if (!archetype || !stats) {
    return (
      <>
        <Hero name={character.name} badges={[]} />
        <p className="bad">Its archetype, {character.archetypeId}, is gone.</p>
      </>
    );
  }
  return (
    <>
      <Hero
        name={character.name}
        icon={<UnitIcon archetype={archetype} />}
        foe={archetype.kind === "enemy"}
        badges={[`${KINDS[archetype.kind].label}: ${archetype.name}`]}
      />
      <p className="fact">
        <span className="fact-label">A character of</span>{" "}
        <button
          type="button"
          className="link-button"
          aria-label={`Open ${archetype.name}`}
          onClick={() => onOpenArchetype(archetype)}
        >
          {archetype.name}
        </button>
      </p>
      <StatsTable stats={stats.base} total={stats.total} scale={scale} />
      <div className="facts">
        <WeaponLine weapon={characterWeapon(library, archetype, character)} />
      </div>
      <fieldset className="group">
        <legend>Gear</legend>
        <Links
          label="Gear"
          items={equippedGear(library, character)}
          none="None."
          note={(g) => `${g.slot} · ${gearBonuses(g)}`}
          onOpen={(g) => onOpenGear(g.id)}
        />
      </fieldset>
    </>
  );
}
