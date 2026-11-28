import {
  battleFor,
  choices,
  currentEncounter,
  encounterLabel,
  enemySummary,
  levelCleared,
  nextLevel,
  resolveTraining,
  travel,
  type Encounter,
  type Run,
} from "../shared";
import { Formation } from "./Formation";
import { iconOf } from "./icons";
import { AllyEncounter } from "./AllyEncounter";
import { GearFind } from "./GearFind";

const DIFFICULTY_WORDS = { easy: "Easy", normal: "Normal", hard: "Hard" };
/** What the signpost says about each road. */
const WAY_WORDS: Record<Encounter["kind"], string> = {
  battle: "Tracks in the mud: a fight",
  ally: "Smoke from a campfire: someone to meet",
  gear: "An overgrown ruin: gear to find",
  training: "A quiet clearing: a place to train",
};
const wayWords = (encounter: Encounter) =>
  encounter.kind === "battle" && encounter.rank === "elite"
    ? "A dangerous road: a hard fight, sure to drop gear"
    : WAY_WORDS[encounter.kind];

/** The encounter at hand, or the fork, the cleared level or the defeat. */
export function EncounterPanel({
  run,
  onChange,
  onFight,
  onAbandon,
}: {
  run: Run;
  onChange: (run: Run) => void;
  onFight: () => void;
  onAbandon: () => void;
}) {
  const encounter = currentEncounter(run);
  if (run.defeated) {
    return (
      <section className="panel" aria-label="Encounter">
        <h2>The party has fallen</h2>
        <p className="muted">
          The run ends on level {run.depth}, at encounter {run.position + 1}.
        </p>
        <button type="button" className="primary" onClick={onAbandon}>
          New run
        </button>
      </section>
    );
  }
  const ways = choices(run);
  if (ways.length > 0) {
    const row = run.map[run.position]!;
    return (
      <section className="panel" aria-label="Encounter">
        <h2>
          The road splits{" "}
          <span className="muted small">
            {run.position + 1} of {run.map.length}
          </span>
        </h2>
        <div className="ways">
          {ways.map((index) => (
            <button
              key={index}
              type="button"
              className="secondary"
              onClick={() => onChange(travel(run, index))}
            >
              {iconOf(row[index]!.encounter)} {wayWords(row[index]!.encounter)}
            </button>
          ))}
        </div>
      </section>
    );
  }
  if (levelCleared(run) || !encounter) {
    return (
      <section className="panel" aria-label="Encounter">
        <h2>Level {run.depth} cleared</h2>
        <p className="muted">The next level's enemies are stronger.</p>
        <button
          type="button"
          className="primary"
          onClick={() => onChange(nextLevel(run))}
        >
          On to level {run.depth + 1}
        </button>
      </section>
    );
  }
  const step = `${run.position + 1} of ${run.map.length}`;

  if (encounter.kind === "battle") {
    const setup = battleFor(run);
    return (
      <section className="panel" aria-label="Encounter">
        <h2>
          {encounterLabel(encounter)}{" "}
          <span className="muted small">
            {DIFFICULTY_WORDS[encounter.difficulty]} · {step}
          </span>
        </h2>
        <p>{setup ? enemySummary(setup) : "Nobody is here."}</p>
        {setup && <Formation run={run} setup={setup} onChange={onChange} />}
        <p className="muted small">
          You can retreat until you give your first command. After that the
          fight is won or the run is over.
        </p>
        <button type="button" className="primary" onClick={onFight}>
          Fight
        </button>
      </section>
    );
  }

  if (encounter.kind === "ally") {
    return (
      <AllyEncounter
        run={run}
        character={encounter.character}
        step={step}
        onChange={onChange}
      />
    );
  }

  if (encounter.kind === "training") {
    return (
      <section className="panel" aria-label="Encounter">
        <h2>
          A quiet clearing <span className="muted small">{step}</span>
        </h2>
        <p>Time to train: one of you gains a level.</p>
        <div className="choices">
          {run.party.map((member) => (
            <button
              key={member.id}
              type="button"
              className="secondary"
              onClick={() => onChange(resolveTraining(run, member.id))}
            >
              Train {member.name}
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <GearFind
      key={run.position}
      run={run}
      gearIds={encounter.gearIds}
      step={step}
      onChange={onChange}
    />
  );
}
