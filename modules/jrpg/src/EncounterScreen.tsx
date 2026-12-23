import {
  battleFor,
  currentEncounter,
  encounterLabel,
  enemySummary,
  resolveTraining,
  type Encounter,
  type Run,
} from "../shared";
import { Formation } from "./Formation";
import { AllyEncounter } from "./AllyEncounter";
import { GearFind } from "./GearFind";
import { Screen } from "./Screen";

const DIFFICULTY_WORDS = { easy: "Easy", normal: "Normal", hard: "Hard" };
const TITLES: Record<Encounter["kind"], string> = {
  battle: "To arms",
  ally: "A campfire",
  gear: "A ruin",
  training: "A clearing",
};

interface EncounterScreenProps {
  run: Run;
  onChange: (run: Run) => void;
  onFight: () => void;
  /** Back to the map; the party still stands at this stop. */
  onBack: () => void;
}

/** The stop the party is at: a battle to prepare for, or a find. */
export function EncounterScreen(props: EncounterScreenProps) {
  const encounter = currentEncounter(props.run);
  if (!encounter) return null;
  return (
    <Screen
      title={TITLES[encounter.kind]}
      header={
        <button type="button" className="link" onClick={props.onBack}>
          ← Map
        </button>
      }
    >
      <EncounterPanel {...props} encounter={encounter} />
    </Screen>
  );
}

function EncounterPanel({
  run,
  encounter,
  onChange,
  onFight,
}: Omit<EncounterScreenProps, "onBack"> & { encounter: Encounter }) {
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
        <p>
          Time to train: one of you gains a level's worth of experience, to
          spend in town.
        </p>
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
      run={run}
      gearIds={encounter.gearIds}
      step={step}
      onChange={onChange}
    />
  );
}
