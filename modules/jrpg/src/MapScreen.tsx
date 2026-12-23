import {
  choices,
  currentEncounter,
  mapLevel,
  travel,
  type Encounter,
  type Run,
} from "../shared";
import { LevelMap } from "./LevelMap";
import { PartyPanel } from "./PartyPanel";
import { RunHeader, Screen } from "./Screen";
import { iconOf } from "./icons";

/** What the signpost says about each road. */
const WAY_WORDS: Record<Encounter["kind"], string> = {
  battle: "Tracks in the mud: a fight",
  ally: "Smoke from a campfire: someone to meet",
  gear: "An overgrown ruin: gear to find",
  training: "A quiet clearing: a place to train",
};
const wayWords = (encounter: Encounter) => {
  if (encounter.kind !== "battle") return WAY_WORDS[encounter.kind];
  if (encounter.rank === "boss") return "The end of the road: the final battle";
  return encounter.rank === "elite"
    ? "A dangerous road: a hard fight for double the gold"
    : WAY_WORDS.battle;
};

interface MapScreenProps {
  run: Run;
  /** The party goes to the stop at hand; `run` is it standing there. */
  onEnter: (run: Run) => void;
  onAbandon: () => void;
}

/** The level's map between encounters: where to go next, and the party. */
export function MapScreen({ run, onEnter, onAbandon }: MapScreenProps) {
  return (
    <Screen
      title={`Level ${run.depth}`}
      header={<RunHeader defeated={run.defeated} onAbandon={onAbandon} />}
    >
      <p className="muted">Enemies here are level {mapLevel(run.depth)}.</p>
      <LevelMap
        run={run}
        onTravel={(index) => onEnter(travel(run, index))}
        onEnter={() => onEnter(run)}
      />
      {run.defeated ? (
        <section className="panel" aria-label="The road ahead">
          <h2>The party has fallen</h2>
          <p className="muted">
            The run ends on level {run.depth}, at encounter {run.position + 1}.
          </p>
          <button type="button" className="primary" onClick={onAbandon}>
            New run
          </button>
        </section>
      ) : (
        <RoadAhead run={run} onEnter={onEnter} />
      )}
      <PartyPanel run={run} />
    </Screen>
  );
}

/** The roads to pick from, or the one stop there is to go to. */
function RoadAhead({ run, onEnter }: Pick<MapScreenProps, "run" | "onEnter">) {
  const row = run.map[run.position] ?? [];
  const here = currentEncounter(run);
  const roads = here
    ? [{ encounter: here, go: run }]
    : choices(run).map((index) => ({
        encounter: row[index]!.encounter,
        go: travel(run, index),
      }));
  return (
    <section className="panel" aria-label="The road ahead">
      <h2>
        {roads.length > 1 ? "The road splits" : "The road ahead"}{" "}
        <span className="muted small">
          {run.position + 1} of {run.map.length}
        </span>
      </h2>
      <div className="ways">
        {roads.map(({ encounter, go }, i) => (
          <button
            key={i}
            type="button"
            className="secondary"
            onClick={() => onEnter(go)}
          >
            {iconOf(encounter)} {wayWords(encounter)}
          </button>
        ))}
      </div>
    </section>
  );
}
