import { useMemo, useState } from "react";
import { VIEWS, type ContentView } from "@jforge/content";
import {
  archetypeOf,
  effectSummary,
  sourcesOf,
  type Archetype,
} from "@jforge/rules/core";
import { meta } from "../meta";
import { ArchetypeView } from "./ArchetypeView";
import { CharacterView } from "./CharacterView";
import { Collection } from "./Collection";
import { gearBonuses } from "./bonuses";
import { GearView } from "./GearView";
import {
  characterGroups,
  classGroups,
  gearGroups,
  rowGroups,
  skillGroups,
} from "./groups";
import { PathsView } from "./PathsView";
import { SkillView } from "./SkillView";
import { KINDS, ROW_NAMES, count } from "./labels";
import { statScale } from "./scale";
import { skillCost } from "./skillCost";
import { loadTab, loadView, saveTab, saveView } from "./storage";
import { TABS, type Tab } from "./tabs";
import { UnitIcon } from "./UnitIcon";

/**
 * Char, the codex: jforge's content, read-only, all of it or what one game
 * uses. Content is written in code (@jforge/content), not here.
 */
export function App() {
  const [viewId, setViewIdState] = useState<ContentView["id"]>(loadView);
  const [tab, setTabState] = useState<Tab>(loadTab);
  // The item open in each tab; switching tabs keeps it.
  const [selected, setSelected] = useState<Partial<Record<Tab, string>>>({});
  const view = VIEWS.find((v) => v.id === viewId) ?? VIEWS[0]!;
  const library = useMemo(() => view.library(), [view]);
  const scale = useMemo(() => statScale(library), [library]);
  const sizes: Record<Tab, number> = {
    Classes: library.archetypes.filter((a) => a.kind === "class").length,
    Paths: 0,
    Enemies: library.archetypes.filter((a) => a.kind === "enemy").length,
    Summons: library.archetypes.filter((a) => a.kind === "summon").length,
    Characters: library.characters.length,
    Skills: library.skills.length,
    Gear: library.gear.length,
  };

  const setView = (next: ContentView["id"]) => {
    setViewIdState(next);
    saveView(next);
  };
  const setTab = (next: Tab) => {
    setTabState(next);
    saveTab(next);
  };
  const select = (inTab: Tab) => (id: string | null) =>
    setSelected((open) => ({ ...open, [inTab]: id ?? undefined }));
  /** Jumps to an item in another tab and opens it. */
  const open = (inTab: Tab, id: string) => {
    setTab(inTab);
    select(inTab)(id);
  };
  const openArchetype = (a: Archetype) => open(KINDS[a.kind].tab, a.id);
  const selection = (inTab: Tab) => ({
    title: inTab,
    selectedId: selected[inTab] ?? null,
    onSelect: select(inTab),
  });

  const archetypes = (kind: Archetype["kind"]) => (
    <Collection
      noun={KINDS[kind].noun}
      {...selection(KINDS[kind].tab)}
      items={library.archetypes.filter((a) => a.kind === kind)}
      icon={(a) => <UnitIcon archetype={a} />}
      grouping={
        kind === "class"
          ? classGroups(library)
          : kind === "enemy"
            ? rowGroups
            : undefined
      }
      note={(a) => {
        const from = sourcesOf(library, a).map((s) => s.name);
        return [
          kind === "enemy" ? "" : `${ROW_NAMES[a.preferredRow] ?? "Front"} row`,
          `${a.baseStats.maxHp} HP`,
          a.skills.length > 0
            ? count(a.skills.length, "skill")
            : "no skills yet",
          from.length > 0 ? `from ${from.join(" or ")}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
      }}
    >
      {(archetype) => (
        <ArchetypeView
          archetype={archetype}
          library={library}
          scale={scale}
          onOpenSkill={(id) => open("Skills", id)}
          onOpenClass={(id) => open("Classes", id)}
          onOpenCharacter={(c) => open("Characters", c.id)}
        />
      )}
    </Collection>
  );

  return (
    <main className="page">
      <header className="top">
        <a className="back" href="/">
          ← jforge
        </a>
        <h1>{meta.title}</h1>
        <p className="muted small tagline">{meta.description}</p>
      </header>

      <div className="segmented games" role="radiogroup" aria-label="Game">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={v.id === view.id}
            className={v.id === view.id ? "selected" : ""}
            onClick={() => setView(v.id)}
          >
            {v.name}
          </button>
        ))}
      </div>

      <div className="tab-strip" role="tablist" aria-label="Section">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={name === tab}
            className={name === tab ? "selected" : ""}
            onClick={() => setTab(name)}
          >
            {name}
            {sizes[name] > 0 && (
              <span className="tab-count" aria-hidden="true">
                {sizes[name]}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "Classes" && archetypes("class")}
      {tab === "Paths" && (
        <PathsView
          library={library}
          onOpenClass={(id) => open("Classes", id)}
        />
      )}
      {tab === "Enemies" && archetypes("enemy")}
      {tab === "Summons" && archetypes("summon")}
      {tab === "Characters" && (
        <Collection
          noun="character"
          {...selection("Characters")}
          items={library.characters}
          grouping={characterGroups(library)}
          icon={(c) => {
            const a = archetypeOf(library, c);
            return a ? <UnitIcon archetype={a} /> : null;
          }}
          note={(c) => archetypeOf(library, c)?.name ?? "?"}
        >
          {(character) => (
            <CharacterView
              character={character}
              library={library}
              scale={scale}
              onOpenArchetype={openArchetype}
              onOpenGear={(id) => open("Gear", id)}
            />
          )}
        </Collection>
      )}
      {tab === "Skills" && (
        <Collection
          noun="skill"
          {...selection("Skills")}
          items={library.skills}
          grouping={skillGroups}
          note={(s) => `${skillCost(s)} · ${effectSummary(s)}`}
        >
          {(skill) => (
            <SkillView
              skill={skill}
              library={library}
              onOpenArchetype={openArchetype}
            />
          )}
        </Collection>
      )}
      {tab === "Gear" && (
        <Collection
          noun="gear"
          {...selection("Gear")}
          items={library.gear}
          grouping={gearGroups}
          note={gearBonuses}
        >
          {(gear) => (
            <GearView
              gear={gear}
              library={library}
              onOpenArchetype={openArchetype}
              onOpenCharacter={(c) => open("Characters", c.id)}
            />
          )}
        </Collection>
      )}
    </main>
  );
}
